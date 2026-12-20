package com.foodrescue.common;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.math.BigDecimal;
import java.util.Arrays;
import java.util.List;
import org.junit.jupiter.api.Test;

class CsvTest {

    @Test
    void neutralizesSpreadsheetFormulas() {
        assertEquals("\"'=HYPERLINK(\"\"x\"\")\"", Csv.cell("=HYPERLINK(\"x\")"));
        assertEquals("'+1", Csv.cell("+1"));
        assertEquals("'@SUM(A1)", Csv.cell("@SUM(A1)"));
        assertEquals("'-2+3", Csv.cell("-2+3"));
    }

    @Test
    void leavesNegativeNumbersAlone() {
        assertEquals("-2.5", Csv.cell(new BigDecimal("-2.5")));
    }

    @Test
    void quotesCommasQuotesAndNewlines() {
        assertEquals("\"a,b\"", Csv.cell("a,b"));
        assertEquals("\"say \"\"hi\"\"\"", Csv.cell("say \"hi\""));
        assertEquals("\"two\nlines\"", Csv.cell("two\nlines"));
    }

    @Test
    void writesRowsWithCrLfAndEmptyNulls() {
        assertEquals("a,,3\r\n", Csv.row(Arrays.asList("a", null, 3)));
        assertEquals("\r\n", Csv.row(List.of()));
    }
}
