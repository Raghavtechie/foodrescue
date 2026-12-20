# Adds demo accounts (password DemoPass12345) and a few live listings around Bengaluru to the LOCAL dev database.
# Needs the backend running on :8080 and ADMIN_EMAIL / ADMIN_PASSWORD in .env. Safe to run again: existing accounts log in.
param([string]$Root = (Split-Path $PSScriptRoot -Parent))
$base = 'http://localhost:8080'
function Call($s, $method, $path, $body = $null) {
    $p = @{ Uri = "$base$path"; Method = $method; UseBasicParsing = $true; ContentType = 'application/json' }
    if ($s) { $p.WebSession = $s }
    if ($null -ne $body) { $p.Body = ($body | ConvertTo-Json -Depth 8 -Compress) }
    try { $r = Invoke-WebRequest @p; if ($r.Content) { return ($r.Content | ConvertFrom-Json) } }
    catch { Write-Host "ERR $method $path -> $($_.ErrorDetails.Message)"; return $null }
}
function Iso([datetime]$d) { $d.ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ") }
$cfg = @{}; Get-Content (Join-Path $Root '.env') | % { $k, $v = $_ -split '=', 2; if ($k) { $cfg[$k.Trim()] = $v } }
$pw = 'DemoPass12345'

function Account($role, $email, $name, $lat, $lng, $extra) {
    $s = New-Object Microsoft.PowerShell.Commands.WebRequestSession
    $body = @{ email = $email; password = $pw; fullName = $name; role = $role; phone = '+91 98765 43210'; city = 'Bengaluru';
               latitude = $lat; longitude = $lng; acceptTerms = $true }
    foreach ($k in $extra.Keys) { $body[$k] = $extra[$k] }
    $res = Call $s POST '/api/auth/register' $body
    if ($res) {
        $t = [regex]::Match($res.devVerificationUrl, 'token=([^&]+)').Groups[1].Value
        $null = Call $s POST '/api/auth/verify-email' @{ token = [uri]::UnescapeDataString($t) }
    } else { $null = Call $s POST '/api/auth/login' @{ email = $email; password = $pw } }
    return $s
}

$admin = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$null = Call $admin POST '/api/auth/login' @{ email = $cfg['ADMIN_EMAIL']; password = $cfg['ADMIN_PASSWORD'] }
$donor = Account 'BUSINESS_DONOR' 'demo-restaurant@example.com' 'Asha Rao' 12.9716 77.5946 @{ organizationName = 'Annapoorna Kitchen'; fssaiLicense = '10019876543210'; address = '14 MG Road, Bengaluru' }
$null = Account 'NGO' 'demo-ngo@example.com' 'Ravi Kumar' 12.98 77.60 @{ organizationName = 'Seva Food Bank'; registrationNumber = 'KA-NGO-2041'; address = '22 Brigade Road, Bengaluru' }
$vol = Account 'VOLUNTEER' 'demo-volunteer@example.com' 'Meera Iyer' 12.975 77.595 @{}
$null = Call $vol PUT '/api/volunteers/me' @{ vehicleType = 'TWO_WHEELER'; availableDays = @('MON','TUE','WED','THU','FRI','SAT','SUN'); serviceRadiusKm = 15; acceptingMissions = $true }
$volMe = Call $vol GET '/api/auth/me'
$volId = if ($volMe.user) { $volMe.user.id } else { $volMe.id }
if ($volId) { $null = Call $admin POST "/api/admin/volunteers/$volId/verification" @{ decision = 'VERIFIED'; notes = 'Demo account' } }

$now = Get-Date
$items = @(
  @{ title = 'Veg biryani and raita'; description = 'Cooked at lunch, packed in sealed trays.'; category = 'PREPARED_MEALS'; foodType = 'PREPARED'; diet = 'VEG'; quantity = 40; unit = 'SERVINGS'; estimatedWeightKg = 14; storage = 'ROOM_TEMPERATURE'; allergens = @('MILK'); prep = -60; by = 150; lat = 12.9716; lng = 77.5946; addr = '14 MG Road, Bengaluru' },
  @{ title = 'Chapati and dal'; description = 'Dinner surplus, kept refrigerated.'; category = 'PREPARED_MEALS'; foodType = 'PREPARED'; diet = 'VEG'; quantity = 25; unit = 'SERVINGS'; estimatedWeightKg = 8; storage = 'REFRIGERATED'; allergens = @('GLUTEN'); prep = -120; by = 600; lat = 12.9352; lng = 77.6245; addr = '5th Block, Koramangala, Bengaluru' },
  @{ title = 'Bananas and apples'; description = 'Fresh fruit, slightly bruised.'; category = 'FRUITS'; foodType = 'RAW_PRODUCE'; diet = 'VEGAN'; quantity = 12; unit = 'KG'; estimatedWeightKg = 12; storage = 'ROOM_TEMPERATURE'; allergens = @(); prep = -180; by = 1440; lat = 12.9784; lng = 77.6408; addr = '100 Feet Road, Indiranagar, Bengaluru' },
  @{ title = 'Packaged bread loaves'; description = 'Best before tomorrow.'; category = 'BAKERY'; foodType = 'PACKAGED'; diet = 'VEG'; quantity = 30; unit = 'PACKETS'; estimatedWeightKg = 12; storage = 'ROOM_TEMPERATURE'; allergens = @('GLUTEN'); prep = -720; by = 2000; lat = 12.9592; lng = 77.6974; addr = 'Marathahalli, Bengaluru' }
)
$existing = (Call $null GET '/api/public/donations?size=50').items | % { $_.title }
foreach ($i in $items) {
    if ($existing -contains $i.title) { continue }
    $b = @{ title = $i.title; description = $i.description; category = $i.category; foodType = $i.foodType; diet = $i.diet; quantity = $i.quantity;
            unit = $i.unit; estimatedWeightKg = $i.estimatedWeightKg; collectBy = (Iso $now.AddMinutes($i.by)); storage = $i.storage;
            allergens = $i.allergens; hygieneAttested = $true; pickupAddress = $i.addr; city = 'Bengaluru'; latitude = $i.lat; longitude = $i.lng;
            pickupInstructions = 'Ask at the front counter'; confirmNotDuplicate = $true }
    if ($null -ne $i.prep) { $b.preparedAt = Iso $now.AddMinutes($i.prep) }
    $c = Call $donor POST '/api/donations' $b
    $d = $c.donation; if (-not $d) { $d = $c }
    if ($d.status -eq 'PENDING_REVIEW') { $null = Call $admin POST "/api/admin/donations/$($d.id)/review" @{ approve = $true; notes = 'Demo' } }
    Write-Host "listing: $($i.title) -> $($d.id)"
}
