# End-to-end smoke test against a running local backend (http://localhost:8080).
# Usage (from FoodRescue): .\scripts\db.ps1 start; . .\scripts\env.ps1; start the backend; then .\scripts\smoke-test.ps1
# Needs ADMIN_EMAIL / ADMIN_PASSWORD in .env and DEV_MAIL_LINKS=true. Creates test accounts with unique emails each run.
param([string]$Root = (Split-Path $PSScriptRoot -Parent))
$ErrorActionPreference = 'Continue'
$base = 'http://localhost:8080'
$script:fails = 0
$script:passes = 0

function Ok($cond, $what) {
    if ($cond) { $script:passes++; Write-Host "PASS $what" } else { $script:fails++; Write-Host "FAIL $what" }
}

function Call($s, $method, $path, $body = $null, $headers = $null, [int]$expect = 0) {
    $p = @{ Uri = "$base$path"; Method = $method; UseBasicParsing = $true; ContentType = 'application/json' }
    if ($s) { $p.WebSession = $s }
    if ($null -ne $body) { $p.Body = ($body | ConvertTo-Json -Depth 8 -Compress) }
    if ($headers) { $p.Headers = $headers }
    try {
        $r = Invoke-WebRequest @p
        if ($expect -ne 0) { Ok ($r.StatusCode -eq $expect) "$method $path -> $($r.StatusCode) (expected $expect)" }
        if ($r.Content -and $r.Headers['Content-Type'] -like 'application/json*') { return ($r.Content | ConvertFrom-Json) }
        return $r.Content
    } catch {
        $code = 0
        if ($_.Exception.Response) { $code = [int]$_.Exception.Response.StatusCode }
        if ($expect -ne 0) { Ok ($code -eq $expect) "$method $path -> $code (expected $expect) $($_.ErrorDetails.Message)" }
        else { $script:fails++; Write-Host "FAIL $method $path -> $code $($_.ErrorDetails.Message)" }
        return $null
    }
}

function Iso([datetime]$d) { $d.ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ") }

function Register($role, $name, $lat, $lng, $extra = @{}) {
    $s = New-Object Microsoft.PowerShell.Commands.WebRequestSession
    $email = "$($role.ToLower())-$stamp@example.com"
    $body = @{ email = $email; password = 'SmokeTest12345'; fullName = $name; role = $role; phone = '+91 98765 43210';
               city = 'Bengaluru'; latitude = $lat; longitude = $lng; acceptTerms = $true }
    foreach ($k in $extra.Keys) { $body[$k] = $extra[$k] }
    $res = Call $s POST '/api/auth/register' $body
    if (-not $res) { throw "register $role failed" }
    $token = [regex]::Match($res.devVerificationUrl, 'token=([^&]+)').Groups[1].Value
    $null = Call $s POST '/api/auth/verify-email' @{ token = [uri]::UnescapeDataString($token) }
    $me = Call $s GET '/api/auth/me'
    Ok ($me.user.emailVerified -or $me.emailVerified) "$role registered and email verified"
    return @{ s = $s; id = $res.user.id; email = $email }
}

function Upload($who, $file) {
    $cookie = ($who.s.Cookies.GetCookies($base) | Where-Object Name -eq 'fr_session').Value
    $out = & curl.exe -s -o NUL -w '%{http_code}' -b "fr_session=$cookie" -F "file=@$file;type=application/pdf" -F 'docType=REGISTRATION_CERTIFICATE' "$base/api/verification/documents"
    Ok ($out -eq '200' -or $out -eq '201') "document upload -> $out"
}

$stamp = Get-Date -Format 'MMddHHmmss'
$envFile = Join-Path $Root '.env'
$cfg = @{}; Get-Content $envFile | ForEach-Object { $k, $v = $_ -split '=', 2; if ($k) { $cfg[$k.Trim()] = $v } }

# ---------------------------------------------------------------- people
$admin = @{ s = (New-Object Microsoft.PowerShell.Commands.WebRequestSession) }
$null = Call $admin.s POST '/api/auth/login' @{ email = $cfg['ADMIN_EMAIL']; password = $cfg['ADMIN_PASSWORD'] } -expect 200

$donor = Register 'BUSINESS_DONOR' 'Smoke Test Restaurant' 12.9716 77.5946 @{ organizationName = "Smoke Kitchen $stamp"; fssaiLicense = '12345678901234'; address = '1 MG Road, Bengaluru' }
$ngo = Register 'NGO' 'Smoke NGO Coordinator' 12.98 77.60 @{ organizationName = "Smoke Food Bank $stamp"; registrationNumber = 'NGO-123'; address = '2 Brigade Road, Bengaluru' }
$vol = Register 'VOLUNTEER' 'Smoke Volunteer' 12.975 77.595

$pdf = Join-Path $env:TEMP 'foodrescue-smoke.pdf'
[IO.File]::WriteAllText($pdf, "%PDF-1.4`n1 0 obj<<>>endobj`ntrailer<<>>`n%%EOF`n")

# ---------------------------------------------------------------- verification
$null = Call $vol.s PUT '/api/volunteers/me' @{ vehicleType = 'TWO_WHEELER'; availableDays = @('MON','TUE','WED','THU','FRI','SAT','SUN'); serviceRadiusKm = 10; acceptingMissions = $true }
$q = Call $admin.s GET '/api/admin/queues'
Ok ($q.organizationsPending -ge 2 -and $q.volunteersPending -ge 1) "admin queues show pending orgs ($($q.organizationsPending)) and volunteers ($($q.volunteersPending))"

$ngoOrg = (Call $ngo.s GET '/api/organizations/mine')
$null = Call $admin.s POST "/api/admin/organizations/$($ngoOrg.id)/verification" @{ decision = 'VERIFIED' } -expect 409   # no documents yet
Upload $ngo $pdf
$null = Call $admin.s POST "/api/admin/organizations/$($ngoOrg.id)/verification" @{ decision = 'REJECTED' } -expect 400  # reason required
$v = Call $admin.s POST "/api/admin/organizations/$($ngoOrg.id)/verification" @{ decision = 'VERIFIED'; notes = 'Registration certificate checked' } -expect 200
Ok ($v.verificationStatus -eq 'VERIFIED') 'NGO verified'
$vv = Call $admin.s POST "/api/admin/volunteers/$($vol.id)/verification" @{ decision = 'VERIFIED' } -expect 200
Ok ($vv.verificationStatus -eq 'VERIFIED') 'volunteer verified'
$detail = Call $admin.s GET "/api/admin/users/$($ngo.id)"
Ok ($detail.documents.Count -eq 1 -and $detail.verificationHistory.Count -eq 1) 'admin user detail has the document and the decision'

# ---------------------------------------------------------------- listing
$now = Get-Date
$listing = @{ title = 'Veg biryani and raita'; description = 'Freshly cooked, packed in trays'; category = 'PREPARED_MEALS';
              foodType = 'PREPARED'; diet = 'VEG'; quantity = 20; unit = 'SERVINGS'; estimatedWeightKg = 8;
              preparedAt = (Iso $now.AddMinutes(-60)); collectBy = (Iso $now.AddMinutes(120)); storage = 'ROOM_TEMPERATURE';
              allergens = @('MILK'); hygieneAttested = $true; pickupAddress = '1 MG Road, Bengaluru'; city = 'Bengaluru';
              latitude = 12.9716; longitude = 77.5946; pickupInstructions = 'Back door'; confirmNotDuplicate = $true }
$created = Call $donor.s POST '/api/donations' $listing
$don = $created.donation; if (-not $don) { $don = $created }
Ok ($null -ne $don.id) "listing created (status $($don.status))"
if ($don.status -eq 'PENDING_REVIEW') {
    $null = Call $admin.s POST "/api/admin/donations/$($don.id)/review" @{ approve = $true; notes = 'Looks fine' } -expect 200
}
$pub = Call $null GET "/api/public/donations/$($don.id)"
Ok ($pub.status -eq 'AVAILABLE') "listing is public and AVAILABLE"

# ---------------------------------------------------------------- reserve, mission, delivery
$key = [guid]::NewGuid().ToString()
$res = Call $ngo.s POST '/api/reservations' @{ donationId = $don.id; quantity = 10; note = 'For evening meal' } @{ 'Idempotency-Key' = $key }
Ok ($null -ne $res.id) "NGO reserved 10 servings (status $($res.status))"
$res2 = Call $ngo.s POST '/api/reservations' @{ donationId = $don.id; quantity = 10 } @{ 'Idempotency-Key' = $key }
Ok ($res2.id -eq $res.id) 'same Idempotency-Key replays the same reservation'

$m = Call $ngo.s POST '/api/missions' @{ reservationId = $res.id; selfPickup = $false; volunteerId = $vol.id; dropAddress = '2 Brigade Road'; dropLatitude = 12.98; dropLongitude = 77.60 }
Ok ($null -ne $m.id) "mission created (status $($m.status))"
if ($m.status -eq 'PENDING') { $m = Call $vol.s POST "/api/missions/$($m.id)/accept" }
$null = Call $ngo.s POST "/api/missions/$($m.id)/reviews" @{ subjectId = $vol.id; rating = 5 } -expect 409   # not delivered yet
foreach ($st in 'PICKUP_STARTED', 'COLLECTED', 'DELIVERED') {
    $m = Call $vol.s POST "/api/missions/$($m.id)/status" @{ status = $st }
    Ok ($m.status -eq $st) "volunteer moved mission to $st"
}
$m = Call $ngo.s POST "/api/missions/$($m.id)/confirm-receipt"
Ok ($null -ne $m.deliveryConfirmedAt) 'NGO confirmed receipt'

# ---------------------------------------------------------------- reviews
$mr = Call $ngo.s GET "/api/missions/$($m.id)/reviews"
Ok ($mr.canReview.Count -eq 2) "NGO can review 2 people (got $($mr.canReview.Count))"
$null = Call $ngo.s POST "/api/missions/$($m.id)/reviews" @{ subjectId = $vol.id; rating = 5; comment = 'On time and careful' } -expect 201
$null = Call $ngo.s POST "/api/missions/$($m.id)/reviews" @{ subjectId = $vol.id; rating = 4 } -expect 409
$null = Call $ngo.s POST "/api/missions/$($m.id)/reviews" @{ subjectId = $ngo.id; rating = 5 } -expect 400
$null = Call $admin.s POST "/api/missions/$($m.id)/reviews" @{ subjectId = $vol.id; rating = 1 } -expect 404
$rating = Call $donor.s GET "/api/users/$($vol.id)/rating"
Ok ($rating.count -eq 1 -and $rating.average -eq 5) "volunteer rating 5.0 from 1 review"
$null = Call $donor.s GET "/api/users/$($vol.id)/reviews" -expect 403
$own = Call $vol.s GET "/api/users/$($vol.id)/reviews"
Ok ($own.items.Count -eq 1) 'volunteer can read own reviews'

# ---------------------------------------------------------------- complaints
$c = Call $ngo.s POST '/api/complaints' @{ category = 'MISREPRESENTATION'; description = 'Quantity was smaller than listed, about 8 servings.'; donationId = $don.id; subjectUserId = $donor.id } -expect 201
$null = Call $ngo.s POST '/api/complaints' @{ category = 'BEHAVIOUR'; description = 'This person was rude to our staff at pickup.'; subjectUserId = $donor.id } -expect 400
$null = Call $admin.s POST '/api/complaints' @{ category = 'OTHER'; description = 'Admin is not involved in this listing at all.'; donationId = $don.id } -expect 403
$null = Call $donor.s GET "/api/complaints/$($c.id)" -expect 404
$null = Call $admin.s POST "/api/admin/complaints/$($c.id)/review" -expect 200
$cl = Call $admin.s POST "/api/admin/complaints/$($c.id)/close" @{ outcome = 'RESOLVED'; resolution = 'Spoke to the donor; listing quantities will be checked.' } -expect 200
Ok ($cl.status -eq 'RESOLVED') 'complaint resolved'
$notes = Call $ngo.s GET '/api/notifications'
Ok (@($notes.items | Where-Object type -eq 'COMPLAINT_UPDATE').Count -ge 2) 'reporter got complaint notifications'

# ---------------------------------------------------------------- analytics
$pi = Call $null GET '/api/public/impact'
Ok ($pi.impact.allTime.deliveries -ge 1 -and $pi.impact.weekly.Count -eq 12) "public impact: $($pi.impact.allTime.deliveries) deliveries, $($pi.impact.allTime.kg) kg, $($pi.impact.allTime.meals) meals"
$dm = Call $donor.s GET '/api/analytics/me'
Ok ($dm.scope -eq 'DONOR' -and $dm.impact.allTime.deliveries -eq 1) "donor dashboard: $($dm.impact.allTime.kg) kg delivered"
$nm = Call $ngo.s GET '/api/analytics/me'
Ok ($nm.scope -eq 'RECIPIENT' -and $nm.impact.allTime.deliveries -eq 1) 'NGO dashboard counts the delivery'
$vm = Call $vol.s GET '/api/analytics/me'
Ok ($vm.scope -eq 'VOLUNTEER' -and $vm.impact.allTime.deliveries -eq 1) "volunteer dashboard counts the delivery (success rate $($vm.activity.successRate))"
$fc = Call $ngo.s GET '/api/analytics/forecast'
Ok ($fc.available -eq $false) "forecast declines with little history: $($fc.message)"
$null = Call $donor.s GET '/api/analytics/forecast' -expect 403
$ov = Call $admin.s GET '/api/admin/analytics/overview'
Ok ($null -ne $ov.usersByRole -and $ov.fulfilmentRate30Days -ne $null) "admin overview (fulfilment rate $($ov.fulfilmentRate30Days))"
$op = Call $admin.s GET '/api/admin/analytics/organizations?days=30'
Ok (@($op | Where-Object name -like "Smoke Food Bank $stamp").Count -eq 1) 'organization performance lists the NGO'
$null = Call $admin.s GET '/api/admin/analytics/forecast'
$csv = Call $admin.s GET '/api/admin/reports/impact.csv'
Ok ($csv -match 'delivered_at_ist' -and $csv -match 'Veg biryani') 'admin impact CSV has header and the delivery'
$null = Call $admin.s GET '/api/admin/reports/impact.csv?from=2026-12-10&to=2026-12-01' -expect 400
$ocsv = Call $admin.s GET '/api/admin/reports/organizations.csv'
Ok ($ocsv -match 'organization_id') 'organizations CSV'
$mycsv = Call $ngo.s GET '/api/analytics/me/impact.csv'
Ok ($mycsv -match 'Veg biryani' -and $mycsv -notmatch 'recipient') 'NGO own CSV without names columns'
$null = Call $ngo.s GET '/api/admin/analytics/overview' -expect 403

# ---------------------------------------------------------------- suspend / reactivate
$sr = Call $admin.s POST "/api/admin/users/$($vol.id)/suspend" @{ reason = 'Smoke test suspension' } -expect 200
Ok ($sr.user.status -eq 'SUSPENDED') "volunteer suspended (released $($sr.missionsReleased), underway $($sr.missionsUnderway))"
$null = Call $vol.s GET '/api/notifications' -expect 401
$null = Call $admin.s POST "/api/admin/users/$($vol.id)/reactivate" @{ reason = 'Smoke test over' } -expect 200
$null = Call $vol.s GET '/api/notifications' -expect 200
$me = Call $admin.s GET '/api/auth/me'
$adminId = if ($me.user) { $me.user.id } else { $me.id }
$null = Call $admin.s POST "/api/admin/users/$adminId/suspend" @{ reason = 'Should not be allowed' } -expect 400
$us = Call $admin.s GET "/api/admin/users?q=smoke&size=50"
Ok ($us.totalItems -ge 3) "admin user search finds $($us.totalItems) smoke users"
$au = Call $admin.s GET '/api/admin/audit?size=100'
Ok ($au.totalItems -ge 5) "audit log has $($au.totalItems) entries"

# ---------------------------------------------------------------- expiry job
$listing.title = 'Chapati bundle'; $listing.quantity = 10
$d2 = Call $donor.s POST '/api/donations' $listing
$d2 = if ($d2.donation) { $d2.donation } else { $d2 }
if ($d2.status -eq 'PENDING_REVIEW') { $null = Call $admin.s POST "/api/admin/donations/$($d2.id)/review" @{ approve = $true } }
$r2 = Call $ngo.s POST '/api/reservations' @{ donationId = $d2.id; quantity = 5 } @{ 'Idempotency-Key' = [guid]::NewGuid().ToString() }
Ok ($r2.status -eq 'HELD') 'second listing reserved (HELD)'
$env:PGPASSWORD = $cfg['DB_PASSWORD']
& psql -q -h localhost -U $cfg['DB_USERNAME'] -d foodrescue -c "UPDATE reservations SET expires_at = now() - interval '1 minute' WHERE id = '$($r2.id)'; UPDATE donations SET collect_by = now() - interval '1 minute', prepared_at = now() - interval '3 hours' WHERE id = '$($d2.id)';"
Write-Host 'waiting up to 75 s for the expiry job...'
$deadline = (Get-Date).AddSeconds(75)
do { Start-Sleep -Seconds 5; $st = @((Call $donor.s GET '/api/donations/mine?size=50').items | Where-Object id -eq $d2.id)[0].status } while ($st -ne 'EXPIRED' -and (Get-Date) -lt $deadline)
Ok ($st -eq 'EXPIRED') "expiry job released the hold and closed the listing as $st"
$first = @((Call $donor.s GET '/api/donations/mine?size=50').items | Where-Object id -eq $don.id)[0]
Write-Host "first listing status now: $($first.status) (10 of 20 delivered, rest still open until its deadline)"

Write-Host ''
Write-Host "RESULT: $($script:passes) passed, $($script:fails) failed"
