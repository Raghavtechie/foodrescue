package com.foodrescue.donation;

import com.foodrescue.donation.Donation.*;
import com.foodrescue.donation.SafetyRecord.Outcome;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Service;

/**
 * Automated eligibility screening for a listing. Passing these checks does NOT mean the food is
 * safe: it only means the listing is not obviously ineligible. Anything that needs a human
 * judgement is routed to admin review instead of being auto-approved.
 *
 * <p>The rules follow the intent of India's FSS (Recovery and Distribution of Surplus Food)
 * Regulations, 2019: surplus food from food businesses should be safe, within shelf life and
 * kept under proper storage; donors and distributors should be identifiable. Those regulations are
 * framed around licensed or registered food business operators, so household donations go through a
 * separate review pathway rather than being treated as commercial surplus.
 */
@Service
public class SafetyCheckService {

    public record Check(String code, Outcome outcome, String message) {}

    /** Facts about the listing and the donor that the checks need. */
    public record Input(
            Category category, FoodType foodType, Diet diet, Storage storage,
            BigDecimal quantity, Unit unit, BigDecimal estimatedWeightKg,
            Instant preparedAt, Instant bestBefore, Instant collectBy,
            String allergens, boolean hygieneAttested,
            boolean household, boolean organizationVerified, boolean hasFssai) {}

    public record Result(List<Check> checks) {
        public boolean rejected() { return checks.stream().anyMatch(c -> c.outcome() == Outcome.FAIL); }
        public boolean needsReview() { return checks.stream().anyMatch(c -> c.outcome() == Outcome.REVIEW); }
        public List<String> failures() {
            return checks.stream().filter(c -> c.outcome() == Outcome.FAIL).map(Check::message).toList();
        }
    }

    /** Maximum time from preparation to the end of collection for cooked food, by storage. */
    static Duration maxPreparedHolding(Storage storage) {
        return switch (storage) {
            case ROOM_TEMPERATURE -> Duration.ofHours(4);
            case REFRIGERATED -> Duration.ofHours(24);
            case FROZEN -> Duration.ofHours(72);
        };
    }

    public Result evaluate(Input in, Instant now) {
        List<Check> checks = new ArrayList<>();

        // 1. Timing
        if (in.preparedAt().isAfter(now.plus(Duration.ofMinutes(5)))) {
            checks.add(new Check("PREPARATION_TIME", Outcome.FAIL, "The preparation or packing time cannot be in the future."));
        } else {
            checks.add(new Check("PREPARATION_TIME", Outcome.PASS, "Preparation or packing time recorded."));
        }
        if (!in.collectBy().isAfter(now.plus(Duration.ofMinutes(30)))) {
            checks.add(new Check("COLLECTION_DEADLINE", Outcome.FAIL,
                    "The collection deadline must be at least 30 minutes from now so someone can reach the food."));
        } else if (!in.collectBy().isAfter(in.preparedAt())) {
            checks.add(new Check("COLLECTION_DEADLINE", Outcome.FAIL, "The collection deadline must be after the preparation time."));
        } else {
            checks.add(new Check("COLLECTION_DEADLINE", Outcome.PASS, "Collection deadline is in the future."));
        }

        // 2. Category and food type must agree (prepared and packaged food follow different rules)
        boolean typeOk = switch (in.category()) {
            case PREPARED_MEALS -> in.foodType() == FoodType.PREPARED;
            case PACKAGED_GROCERIES -> in.foodType() == FoodType.PACKAGED;
            case FRUITS, VEGETABLES -> in.foodType() == FoodType.RAW_PRODUCE || in.foodType() == FoodType.PACKAGED;
            case BAKERY, DAIRY, OTHER -> true;
        };
        checks.add(typeOk
                ? new Check("FOOD_TYPE", Outcome.PASS, "Food type matches the category.")
                : new Check("FOOD_TYPE", Outcome.FAIL, "The food type does not match the category (for example, prepared meals must be marked as prepared food)."));

        // 3. Prepared food: holding time limit and hygiene attestation
        if (in.foodType() == FoodType.PREPARED) {
            Duration limit = maxPreparedHolding(in.storage());
            if (Duration.between(in.preparedAt(), in.collectBy()).compareTo(limit) > 0) {
                checks.add(new Check("PREPARED_HOLDING_TIME", Outcome.FAIL,
                        "Cooked food stored " + label(in.storage()) + " must be collected within " + limit.toHours()
                                + " hours of preparation. Bring the collection deadline forward."));
            } else if (Duration.between(in.preparedAt(), now).compareTo(limit) > 0) {
                checks.add(new Check("PREPARED_HOLDING_TIME", Outcome.FAIL,
                        "This food was prepared more than " + limit.toHours() + " hours ago and can no longer be listed."));
            } else {
                checks.add(new Check("PREPARED_HOLDING_TIME", Outcome.PASS,
                        "Collection falls within " + limit.toHours() + " hours of preparation for " + label(in.storage()) + " storage."));
            }
            checks.add(in.hygieneAttested()
                    ? new Check("HYGIENE_ATTESTATION", Outcome.PASS, "Donor confirmed hygienic preparation, covered storage and no reheated leftovers.")
                    : new Check("HYGIENE_ATTESTATION", Outcome.FAIL, "Confirm the hygiene checklist before listing prepared food."));
        }

        // 4. Packaged food: must be within its best-before / use-by date
        if (in.foodType() == FoodType.PACKAGED) {
            if (in.bestBefore() == null) {
                checks.add(new Check("BEST_BEFORE", Outcome.FAIL, "Packaged food needs its best-before or use-by date."));
            } else if (!in.bestBefore().isAfter(now)) {
                checks.add(new Check("BEST_BEFORE", Outcome.FAIL, "This product is past its best-before date and cannot be listed."));
            } else if (in.collectBy().isAfter(in.bestBefore())) {
                checks.add(new Check("BEST_BEFORE", Outcome.FAIL, "The collection deadline must be on or before the best-before date."));
            } else if (Duration.between(in.collectBy(), in.bestBefore()).toHours() < 24) {
                checks.add(new Check("BEST_BEFORE", Outcome.WARN, "Best-before date is within a day of collection; recipients will be told to use it quickly."));
            } else {
                checks.add(new Check("BEST_BEFORE", Outcome.PASS, "Within best-before date."));
            }
        }

        // 5. Cold chain
        if (in.category() == Category.DAIRY && in.storage() == Storage.ROOM_TEMPERATURE) {
            checks.add(in.foodType() == FoodType.PACKAGED
                    ? new Check("COLD_CHAIN", Outcome.WARN, "Unrefrigerated dairy is only acceptable if it is shelf-stable (for example UHT) and sealed.")
                    : new Check("COLD_CHAIN", Outcome.FAIL, "Fresh dairy must be kept refrigerated."));
        }
        if (in.foodType() == FoodType.PREPARED && in.diet() == Diet.NON_VEG && in.storage() == Storage.ROOM_TEMPERATURE) {
            checks.add(new Check("COLD_CHAIN", Outcome.WARN, "Cooked non-vegetarian food at room temperature is high-risk; collect it as early as possible."));
        }

        // 6. Allergens
        if (in.allergens() == null || in.allergens().isBlank()) {
            checks.add(new Check("ALLERGENS", Outcome.WARN, "No allergen information given; recipients will see that allergens are unconfirmed."));
        } else {
            checks.add(new Check("ALLERGENS", Outcome.PASS, "Allergen information recorded."));
        }

        // 7. Donor pathway: what can be published without a human looking at it
        if (in.household()) {
            checks.add(new Check("DONOR_PATHWAY", Outcome.REVIEW,
                    "Household donation: reviewed by a FoodRescue admin before it is published. Surplus-food rules for food businesses do not automatically cover home kitchens."));
        } else if (!in.organizationVerified()) {
            checks.add(new Check("DONOR_PATHWAY", Outcome.REVIEW,
                    "Your business is not verified yet, so each listing is reviewed by an admin before it is published."));
        } else if (!in.hasFssai()) {
            checks.add(new Check("DONOR_PATHWAY", Outcome.REVIEW, "No FSSAI licence on file: listing needs admin review."));
        } else {
            checks.add(new Check("DONOR_PATHWAY", Outcome.PASS, "Verified food business with an FSSAI licence on file."));
        }

        // 8. Unusually large listings get a human look
        BigDecimal kg = FoodMath.estimateKg(in.unit(), in.quantity(), in.estimatedWeightKg(), in.quantity());
        if (kg.compareTo(new BigDecimal("500")) > 0) {
            checks.add(new Check("QUANTITY", Outcome.REVIEW, "Large listing (about " + kg.toBigInteger() + " kg): an admin will confirm it before publishing."));
        }
        return new Result(checks);
    }

    private static String label(Storage s) {
        return switch (s) {
            case ROOM_TEMPERATURE -> "at room temperature";
            case REFRIGERATED -> "refrigerated";
            case FROZEN -> "frozen";
        };
    }
}
