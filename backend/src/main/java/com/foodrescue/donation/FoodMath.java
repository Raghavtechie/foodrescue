package com.foodrescue.donation;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * Documented conversion assumptions used by matching and impact figures. They are estimates,
 * shown as such in the UI, and are only applied to quantities that were actually delivered.
 *
 * <ul>
 *   <li>Weight: the donor's own weight estimate is used when given (pro-rated by quantity).
 *       Otherwise KG and LITRES count 1 kg per unit; SERVINGS 0.4 kg; PACKETS 0.5 kg; ITEMS 0.25 kg.</li>
 *   <li>Meals: one SERVING is one meal. For other units, one meal is taken as 0.4 kg of food,
 *       so meals = kg / 0.4.</li>
 * </ul>
 */
public final class FoodMath {
    public static final BigDecimal KG_PER_MEAL = new BigDecimal("0.4");

    private FoodMath() {}

    public static BigDecimal defaultKgPerUnit(Donation.Unit unit) {
        return switch (unit) {
            case KG, LITRES -> BigDecimal.ONE;
            case SERVINGS -> new BigDecimal("0.4");
            case PACKETS -> new BigDecimal("0.5");
            case ITEMS -> new BigDecimal("0.25");
        };
    }

    /** Estimated kilograms for {@code qty} units of a listing. */
    public static BigDecimal estimateKg(Donation.Unit unit, BigDecimal totalQuantity, BigDecimal donorWeightKg, BigDecimal qty) {
        if (donorWeightKg != null && donorWeightKg.signum() > 0 && totalQuantity.signum() > 0) {
            return donorWeightKg.multiply(qty).divide(totalQuantity, 2, RoundingMode.HALF_UP);
        }
        return defaultKgPerUnit(unit).multiply(qty).setScale(2, RoundingMode.HALF_UP);
    }

    public static BigDecimal estimateKg(Donation d, BigDecimal qty) {
        return estimateKg(d.getUnit(), d.getQuantity(), d.getEstimatedWeightKg(), qty);
    }

    public static BigDecimal estimateMeals(Donation.Unit unit, BigDecimal qty, BigDecimal kg) {
        if (unit == Donation.Unit.SERVINGS) return qty.setScale(1, RoundingMode.DOWN);
        return kg.divide(KG_PER_MEAL, 1, RoundingMode.DOWN);
    }
}
