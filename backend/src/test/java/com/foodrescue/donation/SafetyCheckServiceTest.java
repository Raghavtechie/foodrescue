package com.foodrescue.donation;

import static org.assertj.core.api.Assertions.assertThat;

import com.foodrescue.donation.Donation.Category;
import com.foodrescue.donation.Donation.Diet;
import com.foodrescue.donation.Donation.FoodType;
import com.foodrescue.donation.Donation.Storage;
import com.foodrescue.donation.Donation.Unit;
import com.foodrescue.donation.SafetyRecord.Outcome;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import org.junit.jupiter.api.Test;

class SafetyCheckServiceTest {

    private final SafetyCheckService service = new SafetyCheckService();
    private static final Instant NOW = Instant.parse("2026-12-18T06:30:00Z");

    private static Instant ago(int minutes) { return NOW.minus(Duration.ofMinutes(minutes)); }
    private static Instant in(int minutes) { return NOW.plus(Duration.ofMinutes(minutes)); }

    /** A listing that passes everything: cooked veg meal at room temperature from a verified, licensed business. */
    private static SafetyCheckService.Input meal(Storage storage, Instant prepared, Instant collectBy) {
        return new SafetyCheckService.Input(Category.PREPARED_MEALS, FoodType.PREPARED, Diet.VEG, storage,
                new BigDecimal("20"), Unit.SERVINGS, new BigDecimal("6"), prepared, null, collectBy,
                "MILK", true, false, true, true);
    }

    private static SafetyCheckService.Input packaged(Instant bestBefore, Instant collectBy) {
        return new SafetyCheckService.Input(Category.PACKAGED_GROCERIES, FoodType.PACKAGED, Diet.VEG, Storage.ROOM_TEMPERATURE,
                new BigDecimal("10"), Unit.PACKETS, null, ago(600), bestBefore, collectBy,
                "GLUTEN", false, false, true, true);
    }

    private SafetyCheckService.Check check(SafetyCheckService.Result r, String code) {
        return r.checks().stream().filter(c -> c.code().equals(code)).findFirst().orElseThrow();
    }

    @Test
    void aGoodListingFromAVerifiedBusinessPassesWithoutReview() {
        var r = service.evaluate(meal(Storage.ROOM_TEMPERATURE, ago(60), in(120)), NOW);
        assertThat(r.rejected()).isFalse();
        assertThat(r.needsReview()).isFalse();
    }

    @Test
    void cookedFoodHoldingLimitsDependOnStorage() {
        // Room temperature: 4 hours from preparation to the end of collection.
        assertThat(service.evaluate(meal(Storage.ROOM_TEMPERATURE, ago(60), in(180)), NOW).rejected()).isFalse();
        var tooLong = service.evaluate(meal(Storage.ROOM_TEMPERATURE, ago(60), in(181)), NOW);
        assertThat(check(tooLong, "PREPARED_HOLDING_TIME").outcome()).isEqualTo(Outcome.FAIL);
        assertThat(check(tooLong, "PREPARED_HOLDING_TIME").message()).contains("4 hours");
        // Refrigerated: 24 hours. Frozen: 72 hours.
        assertThat(service.evaluate(meal(Storage.REFRIGERATED, ago(60), in(20 * 60)), NOW).rejected()).isFalse();
        assertThat(service.evaluate(meal(Storage.REFRIGERATED, ago(60), in(24 * 60)), NOW).rejected()).isTrue();
        assertThat(service.evaluate(meal(Storage.FROZEN, ago(60), in(70 * 60)), NOW).rejected()).isFalse();
    }

    @Test
    void foodPreparedTooLongAgoCannotBeListed() {
        // Refrigerated food made 25 hours ago is past its 24 hours even if the deadline looks fine.
        var r = service.evaluate(meal(Storage.REFRIGERATED, ago(25 * 60), in(60)), NOW);
        assertThat(r.rejected()).isTrue();
    }

    @Test
    void deadlinesMustBeRealistic() {
        assertThat(check(service.evaluate(meal(Storage.REFRIGERATED, ago(60), in(20)), NOW), "COLLECTION_DEADLINE").outcome())
                .as("less than 30 minutes away").isEqualTo(Outcome.FAIL);
        assertThat(check(service.evaluate(meal(Storage.REFRIGERATED, in(60), in(120)), NOW), "PREPARATION_TIME").outcome())
                .as("prepared in the future").isEqualTo(Outcome.FAIL);
    }

    @Test
    void preparedFoodNeedsTheHygieneChecklist() {
        var in = meal(Storage.ROOM_TEMPERATURE, ago(30), in(120));
        var noHygiene = new SafetyCheckService.Input(in.category(), in.foodType(), in.diet(), in.storage(), in.quantity(), in.unit(),
                in.estimatedWeightKg(), in.preparedAt(), in.bestBefore(), in.collectBy(), in.allergens(), false,
                in.household(), in.organizationVerified(), in.hasFssai());
        assertThat(check(service.evaluate(noHygiene, NOW), "HYGIENE_ATTESTATION").outcome()).isEqualTo(Outcome.FAIL);
    }

    @Test
    void packagedFoodMustBeWithinItsBestBeforeDate() {
        assertThat(check(service.evaluate(packaged(null, in(120)), NOW), "BEST_BEFORE").outcome()).isEqualTo(Outcome.FAIL);
        assertThat(check(service.evaluate(packaged(ago(1), in(120)), NOW), "BEST_BEFORE").outcome()).isEqualTo(Outcome.FAIL);
        assertThat(check(service.evaluate(packaged(in(100), in(120)), NOW), "BEST_BEFORE").outcome())
                .as("collection after best-before").isEqualTo(Outcome.FAIL);
        assertThat(check(service.evaluate(packaged(in(600), in(120)), NOW), "BEST_BEFORE").outcome())
                .as("less than a day of margin").isEqualTo(Outcome.WARN);
        assertThat(check(service.evaluate(packaged(in(3 * 24 * 60), in(120)), NOW), "BEST_BEFORE").outcome()).isEqualTo(Outcome.PASS);
    }

    @Test
    void freshDairyMustBeRefrigerated() {
        var dairy = new SafetyCheckService.Input(Category.DAIRY, FoodType.RAW_PRODUCE, Diet.VEG, Storage.ROOM_TEMPERATURE,
                new BigDecimal("5"), Unit.LITRES, null, ago(60), null, in(120), "MILK", false, false, true, true);
        assertThat(check(service.evaluate(dairy, NOW), "COLD_CHAIN").outcome()).isEqualTo(Outcome.FAIL);
    }

    @Test
    void categoryAndFoodTypeMustAgree() {
        var wrong = new SafetyCheckService.Input(Category.PREPARED_MEALS, FoodType.PACKAGED, Diet.VEG, Storage.ROOM_TEMPERATURE,
                new BigDecimal("5"), Unit.PACKETS, null, ago(60), in(3000), in(120), "", false, false, true, true);
        assertThat(check(service.evaluate(wrong, NOW), "FOOD_TYPE").outcome()).isEqualTo(Outcome.FAIL);
    }

    @Test
    void homesUnverifiedAndUnlicensedBusinessesGoToAdminReview() {
        var base = meal(Storage.ROOM_TEMPERATURE, ago(30), in(120));
        var household = new SafetyCheckService.Input(base.category(), base.foodType(), base.diet(), base.storage(), base.quantity(), base.unit(),
                base.estimatedWeightKg(), base.preparedAt(), null, base.collectBy(), "MILK", true, true, false, false);
        var unverified = new SafetyCheckService.Input(base.category(), base.foodType(), base.diet(), base.storage(), base.quantity(), base.unit(),
                base.estimatedWeightKg(), base.preparedAt(), null, base.collectBy(), "MILK", true, false, false, true);
        var noFssai = new SafetyCheckService.Input(base.category(), base.foodType(), base.diet(), base.storage(), base.quantity(), base.unit(),
                base.estimatedWeightKg(), base.preparedAt(), null, base.collectBy(), "MILK", true, false, true, false);
        for (var in : new SafetyCheckService.Input[] {household, unverified, noFssai}) {
            var r = service.evaluate(in, NOW);
            assertThat(r.rejected()).isFalse();
            assertThat(r.needsReview()).isTrue();
        }
    }

    @Test
    void veryLargeListingsGetAHumanLook() {
        var big = new SafetyCheckService.Input(Category.FRUITS, FoodType.RAW_PRODUCE, Diet.VEGAN, Storage.ROOM_TEMPERATURE,
                new BigDecimal("600"), Unit.KG, null, ago(60), null, in(600), "", false, false, true, true);
        assertThat(check(service.evaluate(big, NOW), "QUANTITY").outcome()).isEqualTo(Outcome.REVIEW);
    }

    @Test
    void missingAllergenInformationIsFlaggedButNotBlocking() {
        var none = new SafetyCheckService.Input(Category.FRUITS, FoodType.RAW_PRODUCE, Diet.VEGAN, Storage.ROOM_TEMPERATURE,
                new BigDecimal("5"), Unit.KG, null, ago(60), null, in(600), " ", false, false, true, true);
        var r = service.evaluate(none, NOW);
        assertThat(check(r, "ALLERGENS").outcome()).isEqualTo(Outcome.WARN);
        assertThat(r.rejected()).isFalse();
    }
}
