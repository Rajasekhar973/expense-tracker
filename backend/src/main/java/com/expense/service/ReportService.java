package com.expense.service;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.format.TextStyle;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.Date;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.xddf.usermodel.chart.AxisCrosses;
import org.apache.poi.xddf.usermodel.chart.AxisPosition;
import org.apache.poi.xddf.usermodel.chart.BarDirection;
import org.apache.poi.xddf.usermodel.chart.ChartTypes;
import org.apache.poi.xddf.usermodel.chart.LegendPosition;
import org.apache.poi.xddf.usermodel.chart.XDDFBarChartData;
import org.apache.poi.xddf.usermodel.chart.XDDFCategoryAxis;
import org.apache.poi.xddf.usermodel.chart.XDDFChartData;
import org.apache.poi.xddf.usermodel.chart.XDDFDataSourcesFactory;
import org.apache.poi.xddf.usermodel.chart.XDDFDataSource;
import org.apache.poi.xddf.usermodel.chart.XDDFNumericalDataSource;
import org.apache.poi.xddf.usermodel.chart.XDDFPieChartData;
import org.apache.poi.xddf.usermodel.chart.XDDFValueAxis;
import org.apache.poi.xssf.usermodel.XSSFChart;
import org.apache.poi.xssf.usermodel.XSSFDrawing;
import org.apache.poi.xssf.usermodel.XSSFSheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Service;

import com.expense.entity.Budget;
import com.expense.entity.Transaction;
import com.expense.repository.BudgetRepository;
import com.expense.repository.TransactionRepository;

@Service
public class ReportService {

    private final TransactionRepository transactionRepository;
    private final BudgetRepository budgetRepository;

    public ReportService(TransactionRepository transactionRepository, BudgetRepository budgetRepository) {
        this.transactionRepository = transactionRepository;
        this.budgetRepository = budgetRepository;
    }

    public byte[] generatePdfReport(Long userId, YearMonth month) throws IOException {
        List<Transaction> transactions = getMonthlyTransactions(userId, month);
        List<Budget> budgets = budgetRepository.findAllByUserIdOrderByCategoryAsc(userId);
        MonthlySummary summary = buildMonthlySummary(userId, month, transactions);
        ReportInsights insights = buildReportInsights(summary, transactions, budgets);

        try (PDDocument document = new PDDocument(); ByteArrayOutputStream outputStream = new ByteArrayOutputStream()) {
            PDPage page = new PDPage(PDRectangle.A4);
            document.addPage(page);

            try (PDPageContentStream content = new PDPageContentStream(document, page)) {
                float y = 760;
                drawText(content, buildReportName(month), 50, y, 18, true);
                y -= 24;
                drawText(
                        content,
                        String.format(
                                Locale.ENGLISH,
                                "Income Rs. %.2f | Expense Rs. %.2f | Carry Forward Rs. %.2f | Closing Balance Rs. %.2f",
                                summary.totalIncome,
                                summary.totalExpense,
                                summary.carryForward,
                                summary.getClosingBalance()),
                        50,
                        y,
                        10,
                        false);

                y -= 32;
                drawSummaryCard(content, 50, y, 110, 44, "Income", formatCurrency(summary.totalIncome), 220, 252, 231);
                drawSummaryCard(content, 172, y, 110, 44, "Expense", formatCurrency(summary.totalExpense), 254, 226, 226);
                drawSummaryCard(content, 294, y, 110, 44, "Savings", formatPercent(insights.savingsRate), 219, 234, 254);
                drawSummaryCard(content, 416, y, 128, 44, "Balance", formatCurrency(summary.getClosingBalance()), 237, 233, 254);

                y -= 70;
                drawText(content, "Monthly Insights", 50, y, 12, true);
                y -= 18;
                for (String line : insights.insightLines) {
                    drawText(content, trimToPdfWidth("- " + line), 50, y, 10, false);
                    y -= 15;
                }

                y -= 10;
                drawText(content, "Top Expense Categories", 50, y, 12, true);
                y -= 18;
                y = drawCategoryBars(content, insights, y);

                y -= 12;
                drawText(content, "Daily Expense Trend", 50, y, 12, true);
                y -= 6;
                drawDailyTrend(content, insights, y - 110);
            }

            PDPage analyticsPage = new PDPage(PDRectangle.A4);
            document.addPage(analyticsPage);
            try (PDPageContentStream content = new PDPageContentStream(document, analyticsPage)) {
                float y = 760;
                drawText(content, buildReportName(month) + " - Advanced Insights", 50, y, 16, true);
                y -= 28;
                drawText(content, "Income by Source", 50, y, 12, true);
                y -= 18;
                y = drawLabeledBars(content, insights.incomeBySource, y, 132, 250, 22, 163, 74);

                y -= 16;
                drawText(content, "Weekly Expense Pattern", 50, y, 12, true);
                y -= 18;
                y = drawLabeledBars(content, insights.weeklyExpenses, y, 132, 250, 217, 119, 6);

                y -= 16;
                drawText(content, "Budget vs Actual Spend", 50, y, 12, true);
                y -= 18;
                drawBudgetComparison(content, insights, y);
            }

            PDPage transactionPage = new PDPage(PDRectangle.A4);
            document.addPage(transactionPage);
            try (PDPageContentStream content = new PDPageContentStream(document, transactionPage)) {
                float y = 760;
                drawText(content, buildReportName(month) + " - Transactions", 50, y, 16, true);
                y -= 24;
                drawText(content, "Date | Type | Category/Source | Amount | Description", 50, y, 10, true);
                y -= 18;
                for (Transaction transaction : transactions) {
                    if (y < 55) {
                        break;
                    }

                    String label = transaction.getType().equalsIgnoreCase("expense")
                            ? safeText(transaction.getCategory())
                            : safeText(transaction.getSource());
                    String line = String.format(
                            Locale.ENGLISH,
                            "%s | %s | %s | Rs. %.2f | %s",
                            transaction.getDate(),
                            transaction.getType(),
                            label,
                            transaction.getAmount(),
                            safeText(transaction.getDescription()));
                    drawText(content, trimToPdfWidth(line), 50, y, 9, false);
                    y -= 14;
                }
            }

            document.save(outputStream);
            return outputStream.toByteArray();
        }
    }

    public byte[] generateExcelReport(Long userId, YearMonth month) throws IOException {
        List<Transaction> transactions = getMonthlyTransactions(userId, month);
        List<Budget> budgets = budgetRepository.findAllByUserIdOrderByCategoryAsc(userId);
        MonthlySummary summary = buildMonthlySummary(userId, month, transactions);
        ReportInsights insights = buildReportInsights(summary, transactions, budgets);

        try (XSSFWorkbook workbook = new XSSFWorkbook(); ByteArrayOutputStream outputStream = new ByteArrayOutputStream()) {
            XSSFSheet summarySheet = workbook.createSheet("Summary");
            XSSFSheet breakdownSheet = workbook.createSheet("Breakdown");
            XSSFSheet transactionSheet = workbook.createSheet("Expenses");

            Row titleRow = summarySheet.createRow(0);
            titleRow.createCell(0).setCellValue(buildReportName(month));
            summarySheet.createRow(1).createCell(0).setCellValue("User-friendly monthly insights");

            Row summaryHeader = summarySheet.createRow(3);
            summaryHeader.createCell(0).setCellValue("Metric");
            summaryHeader.createCell(1).setCellValue("Value");
            writeMetric(summarySheet, 4, "Carry Forward", summary.carryForward);
            writeMetric(summarySheet, 5, "Income", summary.totalIncome);
            writeMetric(summarySheet, 6, "Expense", summary.totalExpense);
            writeMetric(summarySheet, 7, "Closing Balance", summary.getClosingBalance());
            writeMetric(summarySheet, 8, "Savings Rate %", insights.savingsRate);
            writeMetric(summarySheet, 9, "Expense Ratio %", insights.expenseToIncomeRatio);

            int insightRow = 11;
            summarySheet.createRow(insightRow++).createCell(0).setCellValue("Readable Insights");
            for (String line : insights.insightLines) {
                summarySheet.createRow(insightRow++).createCell(0).setCellValue(line);
            }

            breakdownSheet.createRow(0).createCell(0).setCellValue("Expense Category");
            breakdownSheet.getRow(0).createCell(1).setCellValue("Amount");
            int breakdownRow = 1;
            for (Map.Entry<String, Double> entry : insights.expenseByCategory.entrySet()) {
                Row row = breakdownSheet.createRow(breakdownRow++);
                row.createCell(0).setCellValue(entry.getKey());
                row.createCell(1).setCellValue(entry.getValue());
            }

            int dailyStart = breakdownRow + 2;
            breakdownSheet.createRow(dailyStart).createCell(0).setCellValue("Day");
            breakdownSheet.getRow(dailyStart).createCell(1).setCellValue("Expense");
            int dailyRow = dailyStart + 1;
            for (Map.Entry<LocalDate, Double> entry : insights.dailyExpenses.entrySet()) {
                Row row = breakdownSheet.createRow(dailyRow++);
                row.createCell(0).setCellValue(entry.getKey().format(DateTimeFormatter.ofPattern("dd MMM")));
                row.createCell(1).setCellValue(entry.getValue());
            }

            int incomeStart = dailyRow + 2;
            breakdownSheet.createRow(incomeStart).createCell(0).setCellValue("Income Source");
            breakdownSheet.getRow(incomeStart).createCell(1).setCellValue("Amount");
            int incomeRow = incomeStart + 1;
            for (Map.Entry<String, Double> entry : insights.incomeBySource.entrySet()) {
                Row row = breakdownSheet.createRow(incomeRow++);
                row.createCell(0).setCellValue(entry.getKey());
                row.createCell(1).setCellValue(entry.getValue());
            }

            int weeklyStart = incomeRow + 2;
            breakdownSheet.createRow(weeklyStart).createCell(0).setCellValue("Week");
            breakdownSheet.getRow(weeklyStart).createCell(1).setCellValue("Expense");
            int weeklyRow = weeklyStart + 1;
            for (Map.Entry<String, Double> entry : insights.weeklyExpenses.entrySet()) {
                Row row = breakdownSheet.createRow(weeklyRow++);
                row.createCell(0).setCellValue(entry.getKey());
                row.createCell(1).setCellValue(entry.getValue());
            }

            int budgetStart = weeklyRow + 2;
            breakdownSheet.createRow(budgetStart).createCell(0).setCellValue("Category");
            breakdownSheet.getRow(budgetStart).createCell(1).setCellValue("Budget");
            breakdownSheet.getRow(budgetStart).createCell(2).setCellValue("Spent");
            int budgetRow = budgetStart + 1;
            for (Map.Entry<String, Double> entry : insights.budgetTargets.entrySet()) {
                Row row = breakdownSheet.createRow(budgetRow++);
                row.createCell(0).setCellValue(entry.getKey());
                row.createCell(1).setCellValue(entry.getValue());
                row.createCell(2).setCellValue(insights.actualSpendByBudget.getOrDefault(entry.getKey(), 0d));
            }

            Row header = transactionSheet.createRow(0);
            header.createCell(0).setCellValue("Date");
            header.createCell(1).setCellValue("Type");
            header.createCell(2).setCellValue("Category / Source");
            header.createCell(3).setCellValue("Description");
            header.createCell(4).setCellValue("Amount");

            int rowIndex = 1;
            for (Transaction transaction : transactions) {
                Row row = transactionSheet.createRow(rowIndex++);
                row.createCell(0).setCellValue(transaction.getDate().toString());
                row.createCell(1).setCellValue(transaction.getType());
                row.createCell(2).setCellValue(transaction.getType().equalsIgnoreCase("expense")
                        ? safeText(transaction.getCategory())
                        : safeText(transaction.getSource()));
                row.createCell(3).setCellValue(safeText(transaction.getDescription()));
                row.createCell(4).setCellValue(transaction.getAmount());
            }

            addExpenseCategoryPieChart(summarySheet, breakdownSheet, breakdownRow - 1);
            addDailyExpenseChart(summarySheet, breakdownSheet, dailyStart + 1, dailyRow - 1);
            addIncomeSourceChart(summarySheet, breakdownSheet, incomeStart + 1, incomeRow - 1);
            addWeeklyExpenseChart(summarySheet, breakdownSheet, weeklyStart + 1, weeklyRow - 1);
            addBudgetVsActualChart(summarySheet, breakdownSheet, budgetStart + 1, budgetRow - 1);

            for (int column = 0; column < 5; column++) {
                transactionSheet.autoSizeColumn(column);
            }
            for (int column = 0; column < 2; column++) {
                summarySheet.autoSizeColumn(column);
                breakdownSheet.autoSizeColumn(column);
            }

            workbook.write(outputStream);
            return outputStream.toByteArray();
        }
    }

    public String buildPdfFileName(YearMonth month) {
        return buildReportName(month) + ".pdf";
    }

    public String buildExcelFileName(YearMonth month) {
        return buildReportName(month) + ".xlsx";
    }

    private List<Transaction> getMonthlyTransactions(Long userId, YearMonth month) {
        Date start = Date.from(month.atDay(1).atStartOfDay(ZoneId.systemDefault()).toInstant());
        Date end = Date.from(month.plusMonths(1).atDay(1).atStartOfDay(ZoneId.systemDefault()).minusNanos(1).toInstant());
        return transactionRepository.findAllByUserIdAndDateBetweenOrderByDateDesc(userId, start, end);
    }

    private String buildReportName(YearMonth month) {
        return month.getMonth().getDisplayName(TextStyle.FULL, Locale.ENGLISH) + " Expense Report";
    }

    private String safeText(String value) {
        return value == null ? "" : value;
    }

    private String trimToPdfWidth(String value) {
        return value.length() <= 100 ? value : value.substring(0, 97) + "...";
    }

    private ReportInsights buildReportInsights(
            MonthlySummary summary,
            List<Transaction> currentMonthTransactions,
            List<Budget> budgets) {
        Map<String, Double> expenseByCategory = currentMonthTransactions.stream()
                .filter(transaction -> "expense".equalsIgnoreCase(transaction.getType()))
                .collect(Collectors.groupingBy(
                        transaction -> normalizeLabel(transaction.getCategory()),
                        LinkedHashMap::new,
                        Collectors.summingDouble(Transaction::getAmount)));

        expenseByCategory = expenseByCategory.entrySet().stream()
                .sorted(Map.Entry.<String, Double>comparingByValue(Comparator.reverseOrder()))
                .collect(Collectors.toMap(
                        Map.Entry::getKey,
                        Map.Entry::getValue,
                        (left, right) -> left,
                        LinkedHashMap::new));

        Map<String, Double> incomeBySource = currentMonthTransactions.stream()
                .filter(transaction -> "income".equalsIgnoreCase(transaction.getType()))
                .collect(Collectors.groupingBy(
                        transaction -> normalizeLabel(transaction.getSource()),
                        LinkedHashMap::new,
                        Collectors.summingDouble(Transaction::getAmount)));

        incomeBySource = incomeBySource.entrySet().stream()
                .sorted(Map.Entry.<String, Double>comparingByValue(Comparator.reverseOrder()))
                .collect(Collectors.toMap(
                        Map.Entry::getKey,
                        Map.Entry::getValue,
                        (left, right) -> left,
                        LinkedHashMap::new));

        Map<LocalDate, Double> dailyExpenses = currentMonthTransactions.stream()
                .filter(transaction -> "expense".equalsIgnoreCase(transaction.getType()))
                .collect(Collectors.groupingBy(
                        transaction -> transaction.getDate().toInstant().atZone(ZoneId.systemDefault()).toLocalDate(),
                        LinkedHashMap::new,
                        Collectors.summingDouble(Transaction::getAmount)));

        Map<String, Double> weeklyExpenses = new LinkedHashMap<>();
        weeklyExpenses.put("Week 1", 0d);
        weeklyExpenses.put("Week 2", 0d);
        weeklyExpenses.put("Week 3", 0d);
        weeklyExpenses.put("Week 4", 0d);
        weeklyExpenses.put("Week 5", 0d);
        for (Map.Entry<LocalDate, Double> entry : dailyExpenses.entrySet()) {
            int weekNumber = ((entry.getKey().getDayOfMonth() - 1) / 7) + 1;
            String key = "Week " + Math.min(weekNumber, 5);
            weeklyExpenses.computeIfPresent(key, (ignored, current) -> current + entry.getValue());
        }

        Map<String, Double> budgetTargets = new LinkedHashMap<>();
        Map<String, Double> actualSpendByBudget = new LinkedHashMap<>();
        for (Budget budget : budgets) {
            String category = normalizeLabel(budget.getCategory());
            double spent = expenseByCategory.getOrDefault(category, 0d);
            budgetTargets.put(category, budget.getAmount());
            actualSpendByBudget.put(category, spent);
        }

        int incomeCount = (int) currentMonthTransactions.stream()
                .filter(transaction -> "income".equalsIgnoreCase(transaction.getType()))
                .count();
        int expenseCount = (int) currentMonthTransactions.stream()
                .filter(transaction -> "expense".equalsIgnoreCase(transaction.getType()))
                .count();

        long activeExpenseDays = dailyExpenses.size();
        double averageDailyExpense = activeExpenseDays > 0 ? summary.totalExpense / activeExpenseDays : 0;
        double savingsRate = summary.totalIncome > 0
                ? ((summary.totalIncome - summary.totalExpense) / summary.totalIncome) * 100
                : 0;
        double expenseToIncomeRatio = summary.totalIncome > 0
                ? (summary.totalExpense / summary.totalIncome) * 100
                : 0;

        String topCategory = expenseByCategory.entrySet().stream()
                .findFirst()
                .map(entry -> entry.getKey() + " (Rs. " + formatAmount(entry.getValue()) + ")")
                .orElse("No expense category yet");

        String topIncomeSource = incomeBySource.entrySet().stream()
                .findFirst()
                .map(entry -> entry.getKey() + " (Rs. " + formatAmount(entry.getValue()) + ")")
                .orElse("No income source yet");

        Map.Entry<LocalDate, Double> highestSpendDay = dailyExpenses.entrySet().stream()
                .max(Map.Entry.comparingByValue())
                .orElse(null);

        Transaction highestExpense = currentMonthTransactions.stream()
                .filter(transaction -> "expense".equalsIgnoreCase(transaction.getType()))
                .max(Comparator.comparingDouble(Transaction::getAmount))
                .orElse(null);

        List<String> insightLines = new ArrayList<>();
        insightLines.add("Transactions recorded: " + currentMonthTransactions.size() + " total (" + incomeCount
                + " income, " + expenseCount + " expense).");
        insightLines.add("Top expense category: " + topCategory + ".");
        insightLines.add("Top income source: " + topIncomeSource + ".");
        insightLines.add("Average daily expense: Rs. " + formatAmount(averageDailyExpense) + ".");
        insightLines.add("Expense to income ratio: " + formatAmount(expenseToIncomeRatio) + "%.");
        insightLines.add(buildBudgetInsight(expenseByCategory, budgets));
        insightLines.add(highestSpendDay == null
                ? "No spending day pattern found."
                : "Highest spend day: " + highestSpendDay.getKey().format(DateTimeFormatter.ofPattern("dd MMM"))
                        + " with Rs. " + formatAmount(highestSpendDay.getValue()) + ".");
        insightLines.add(highestExpense == null
                ? "No single large expense recorded."
                : "Largest single expense: " + normalizeLabel(highestExpense.getCategory()) + " for Rs. "
                        + formatAmount(highestExpense.getAmount()) + ".");

        return new ReportInsights(
                expenseByCategory,
                incomeBySource,
                dailyExpenses,
                weeklyExpenses,
                budgetTargets,
                actualSpendByBudget,
                insightLines,
                savingsRate,
                expenseToIncomeRatio);
    }

    private String buildBudgetInsight(Map<String, Double> expenseByCategory, List<Budget> budgets) {
        if (budgets.isEmpty()) {
            return "No category budgets were set for this month.";
        }

        List<String> exceeded = budgets.stream()
                .filter(budget -> expenseByCategory.getOrDefault(normalizeLabel(budget.getCategory()), 0d) > budget.getAmount())
                .map(budget -> normalizeLabel(budget.getCategory()))
                .toList();

        if (exceeded.isEmpty()) {
            return "All tracked category budgets stayed within limit this month.";
        }

        return "Budget exceeded in: " + String.join(", ", exceeded) + ".";
    }

    private String normalizeLabel(String value) {
        String safe = safeText(value).trim();
        return safe.isEmpty() ? "Other" : safe;
    }

    private String formatCurrency(double amount) {
        return "Rs. " + formatAmount(amount);
    }

    private String formatPercent(double value) {
        return formatAmount(value) + "%";
    }

    private String formatAmount(double amount) {
        return String.format(Locale.ENGLISH, "%.2f", amount);
    }

    private void drawText(PDPageContentStream content, String text, float x, float y, int size, boolean bold)
            throws IOException {
        content.beginText();
        content.setFont(
                new PDType1Font(bold ? Standard14Fonts.FontName.HELVETICA_BOLD : Standard14Fonts.FontName.HELVETICA),
                size);
        content.newLineAtOffset(x, y);
        content.showText(text);
        content.endText();
    }

    private void drawSummaryCard(PDPageContentStream content, float x, float y, float width, float height,
            String title, String value, int red, int green, int blue) throws IOException {
        setFillColor(content, red, green, blue);
        content.addRect(x, y - height, width, height);
        content.fill();
        setFillColor(content, 0, 0, 0);
        drawText(content, title, x + 8, y - 15, 9, true);
        drawText(content, value, x + 8, y - 31, 10, true);
    }

    private float drawCategoryBars(PDPageContentStream content, ReportInsights insights, float y) throws IOException {
        List<Map.Entry<String, Double>> categories = insights.expenseByCategory.entrySet().stream().limit(5).toList();
        if (categories.isEmpty()) {
            drawText(content, "No expense categories for this month.", 50, y, 10, false);
            return y - 14;
        }

        double max = categories.stream().mapToDouble(Map.Entry::getValue).max().orElse(0);
        if (max <= 0) {
            max = 1;
        }
        for (Map.Entry<String, Double> entry : categories) {
            drawText(content, trimToPdfWidth(entry.getKey()), 50, y, 10, true);
            float barWidth = (float) ((entry.getValue() / max) * 250);
            setFillColor(content, 37, 99, 235);
            content.addRect(170, y - 8, barWidth, 10);
            content.fill();
            setFillColor(content, 0, 0, 0);
            drawText(content, formatCurrency(entry.getValue()), 430, y, 9, false);
            y -= 18;
        }
        return y;
    }

    private float drawLabeledBars(
            PDPageContentStream content,
            Map<String, Double> data,
            float y,
            float labelX,
            float maxBarWidth,
            int red,
            int green,
            int blue) throws IOException {
        List<Map.Entry<String, Double>> items = data.entrySet().stream().limit(5).toList();
        if (items.isEmpty()) {
            drawText(content, "No data available for this section.", 50, y, 10, false);
            return y - 14;
        }

        double max = items.stream().mapToDouble(Map.Entry::getValue).max().orElse(0);
        if (max <= 0) {
            max = 1;
        }
        for (Map.Entry<String, Double> entry : items) {
            drawText(content, trimToPdfWidth(entry.getKey()), 50, y, 10, true);
            float barWidth = (float) ((entry.getValue() / max) * maxBarWidth);
            setFillColor(content, red, green, blue);
            content.addRect(labelX, y - 8, barWidth, 10);
            content.fill();
            setFillColor(content, 0, 0, 0);
            drawText(content, formatCurrency(entry.getValue()), 430, y, 9, false);
            y -= 18;
        }
        return y;
    }

    private void drawBudgetComparison(PDPageContentStream content, ReportInsights insights, float y) throws IOException {
        if (insights.budgetTargets.isEmpty()) {
            drawText(content, "No budgets available to compare for this month.", 50, y, 10, false);
            return;
        }

        for (Map.Entry<String, Double> entry : insights.budgetTargets.entrySet()) {
            double spent = insights.actualSpendByBudget.getOrDefault(entry.getKey(), 0d);
            drawText(content, trimToPdfWidth(entry.getKey()), 50, y, 10, true);
            setFillColor(content, 191, 219, 254);
            content.addRect(170, y - 9, 120, 10);
            content.fill();
            float spentWidth = (float) (entry.getValue() <= 0 ? 0 : Math.min((spent / entry.getValue()) * 120, 150));
            setFillColor(
                    content,
                    spent > entry.getValue() ? 220 : 37,
                    spent > entry.getValue() ? 38 : 99,
                    spent > entry.getValue() ? 38 : 235);
            content.addRect(170, y - 9, spentWidth, 10);
            content.fill();
            setFillColor(content, 0, 0, 0);
            drawText(
                    content,
                    "Budget " + formatCurrency(entry.getValue()) + " | Spent " + formatCurrency(spent),
                    300,
                    y,
                    8,
                    false);
            y -= 18;
            if (y < 70) {
                break;
            }
        }
    }

    private void drawDailyTrend(PDPageContentStream content, ReportInsights insights, float chartBottom) throws IOException {
        setStrokeColor(content, 180, 190, 200);
        content.addRect(50, chartBottom, 495, 100);
        content.stroke();

        List<Map.Entry<LocalDate, Double>> days = insights.dailyExpenses.entrySet().stream().limit(12).toList();
        if (days.isEmpty()) {
            drawText(content, "No expense activity found.", 60, chartBottom + 50, 10, false);
            return;
        }

        double max = days.stream().mapToDouble(Map.Entry::getValue).max().orElse(0);
        if (max <= 0) {
            max = 1;
        }
        float x = 60;
        for (Map.Entry<LocalDate, Double> entry : days) {
            float height = (float) ((entry.getValue() / max) * 70);
            setFillColor(content, 20, 184, 166);
            content.addRect(x, chartBottom + 12, 24, height);
            content.fill();
            setFillColor(content, 0, 0, 0);
            drawText(content, entry.getKey().format(DateTimeFormatter.ofPattern("dd")), x, chartBottom + 2, 8, false);
            x += 34;
        }
    }

    private void setFillColor(PDPageContentStream content, int red, int green, int blue) throws IOException {
        content.setNonStrokingColor(red / 255f, green / 255f, blue / 255f);
    }

    private void setStrokeColor(PDPageContentStream content, int red, int green, int blue) throws IOException {
        content.setStrokingColor(red / 255f, green / 255f, blue / 255f);
    }

    private void writeMetric(XSSFSheet sheet, int rowIndex, String label, double value) {
        Row row = sheet.createRow(rowIndex);
        row.createCell(0).setCellValue(label);
        row.createCell(1).setCellValue(value);
    }

    private void addExpenseCategoryPieChart(XSSFSheet summarySheet, XSSFSheet breakdownSheet, int lastRow) {
        if (lastRow < 1) {
            return;
        }

        XSSFDrawing drawing = summarySheet.createDrawingPatriarch();
        XSSFChart chart = drawing.createChart(drawing.createAnchor(0, 0, 0, 0, 3, 3, 10, 18));
        chart.setTitleText("Expense Split");
        chart.getOrAddLegend().setPosition(LegendPosition.RIGHT);

        XDDFDataSource<String> categories = XDDFDataSourcesFactory.fromStringCellRange(
                breakdownSheet,
                new org.apache.poi.ss.util.CellRangeAddress(1, lastRow, 0, 0));
        XDDFNumericalDataSource<Double> values = XDDFDataSourcesFactory.fromNumericCellRange(
                breakdownSheet,
                new org.apache.poi.ss.util.CellRangeAddress(1, lastRow, 1, 1));
        XDDFChartData data = chart.createData(ChartTypes.PIE, null, null);
        XDDFPieChartData.Series series = (XDDFPieChartData.Series) data.addSeries(categories, values);
        series.setTitle("Expenses", null);
        chart.plot(data);
    }

    private void addDailyExpenseChart(XSSFSheet summarySheet, XSSFSheet breakdownSheet, int startRow, int endRow) {
        if (endRow < startRow) {
            return;
        }

        XSSFDrawing drawing = summarySheet.createDrawingPatriarch();
        XSSFChart chart = drawing.createChart(drawing.createAnchor(0, 0, 0, 0, 3, 19, 10, 34));
        chart.setTitleText("Daily Expense Trend");

        XDDFCategoryAxis bottomAxis = chart.createCategoryAxis(AxisPosition.BOTTOM);
        XDDFValueAxis leftAxis = chart.createValueAxis(AxisPosition.LEFT);
        leftAxis.setCrosses(AxisCrosses.AUTO_ZERO);

        XDDFDataSource<String> labels = XDDFDataSourcesFactory.fromStringCellRange(
                breakdownSheet,
                new org.apache.poi.ss.util.CellRangeAddress(startRow, endRow, 0, 0));
        XDDFNumericalDataSource<Double> values = XDDFDataSourcesFactory.fromNumericCellRange(
                breakdownSheet,
                new org.apache.poi.ss.util.CellRangeAddress(startRow, endRow, 1, 1));

        XDDFBarChartData data = (XDDFBarChartData) chart.createData(ChartTypes.BAR, bottomAxis, leftAxis);
        data.setBarDirection(BarDirection.COL);
        data.addSeries(labels, values);
        chart.plot(data);
    }

    private void addIncomeSourceChart(XSSFSheet summarySheet, XSSFSheet breakdownSheet, int startRow, int endRow) {
        if (endRow < startRow) {
            return;
        }

        XSSFDrawing drawing = summarySheet.createDrawingPatriarch();
        XSSFChart chart = drawing.createChart(drawing.createAnchor(0, 0, 0, 0, 10, 3, 17, 18));
        chart.setTitleText("Income by Source");
        chart.getOrAddLegend().setPosition(LegendPosition.RIGHT);

        XDDFDataSource<String> labels = XDDFDataSourcesFactory.fromStringCellRange(
                breakdownSheet,
                new org.apache.poi.ss.util.CellRangeAddress(startRow, endRow, 0, 0));
        XDDFNumericalDataSource<Double> values = XDDFDataSourcesFactory.fromNumericCellRange(
                breakdownSheet,
                new org.apache.poi.ss.util.CellRangeAddress(startRow, endRow, 1, 1));
        XDDFChartData data = chart.createData(ChartTypes.PIE, null, null);
        XDDFPieChartData.Series series = (XDDFPieChartData.Series) data.addSeries(labels, values);
        series.setTitle("Income", null);
        chart.plot(data);
    }

    private void addWeeklyExpenseChart(XSSFSheet summarySheet, XSSFSheet breakdownSheet, int startRow, int endRow) {
        if (endRow < startRow) {
            return;
        }

        XSSFDrawing drawing = summarySheet.createDrawingPatriarch();
        XSSFChart chart = drawing.createChart(drawing.createAnchor(0, 0, 0, 0, 10, 19, 17, 34));
        chart.setTitleText("Weekly Expense Pattern");

        XDDFCategoryAxis bottomAxis = chart.createCategoryAxis(AxisPosition.BOTTOM);
        XDDFValueAxis leftAxis = chart.createValueAxis(AxisPosition.LEFT);
        leftAxis.setCrosses(AxisCrosses.AUTO_ZERO);

        XDDFDataSource<String> labels = XDDFDataSourcesFactory.fromStringCellRange(
                breakdownSheet,
                new org.apache.poi.ss.util.CellRangeAddress(startRow, endRow, 0, 0));
        XDDFNumericalDataSource<Double> values = XDDFDataSourcesFactory.fromNumericCellRange(
                breakdownSheet,
                new org.apache.poi.ss.util.CellRangeAddress(startRow, endRow, 1, 1));
        XDDFBarChartData data = (XDDFBarChartData) chart.createData(ChartTypes.BAR, bottomAxis, leftAxis);
        data.setBarDirection(BarDirection.COL);
        data.addSeries(labels, values);
        chart.plot(data);
    }

    private void addBudgetVsActualChart(XSSFSheet summarySheet, XSSFSheet breakdownSheet, int startRow, int endRow) {
        if (endRow < startRow) {
            return;
        }

        XSSFDrawing drawing = summarySheet.createDrawingPatriarch();
        XSSFChart chart = drawing.createChart(drawing.createAnchor(0, 0, 0, 0, 17, 3, 25, 20));
        chart.setTitleText("Budget vs Actual");
        chart.getOrAddLegend().setPosition(LegendPosition.BOTTOM);

        XDDFCategoryAxis bottomAxis = chart.createCategoryAxis(AxisPosition.BOTTOM);
        XDDFValueAxis leftAxis = chart.createValueAxis(AxisPosition.LEFT);
        leftAxis.setCrosses(AxisCrosses.AUTO_ZERO);

        XDDFDataSource<String> labels = XDDFDataSourcesFactory.fromStringCellRange(
                breakdownSheet,
                new org.apache.poi.ss.util.CellRangeAddress(startRow, endRow, 0, 0));
        XDDFNumericalDataSource<Double> budgetValues = XDDFDataSourcesFactory.fromNumericCellRange(
                breakdownSheet,
                new org.apache.poi.ss.util.CellRangeAddress(startRow, endRow, 1, 1));
        XDDFNumericalDataSource<Double> spentValues = XDDFDataSourcesFactory.fromNumericCellRange(
                breakdownSheet,
                new org.apache.poi.ss.util.CellRangeAddress(startRow, endRow, 2, 2));

        XDDFBarChartData data = (XDDFBarChartData) chart.createData(ChartTypes.BAR, bottomAxis, leftAxis);
        data.setBarDirection(BarDirection.COL);
        data.addSeries(labels, budgetValues).setTitle("Budget", null);
        data.addSeries(labels, spentValues).setTitle("Spent", null);
        chart.plot(data);
    }

    private MonthlySummary buildMonthlySummary(Long userId, YearMonth month, List<Transaction> currentMonthTransactions) {
        Date previousStart = Date.from(month.atDay(1).atStartOfDay(ZoneId.systemDefault()).toInstant());
        List<Transaction> previousTransactions =
                transactionRepository.findAllByUserIdAndDateBetweenOrderByDateDesc(
                        userId,
                        new Date(0),
                        new Date(previousStart.getTime() - 1));

        double carryForward = previousTransactions.stream()
                .mapToDouble(transaction -> "income".equalsIgnoreCase(transaction.getType())
                        ? transaction.getAmount()
                        : -transaction.getAmount())
                .sum();

        double totalIncome = currentMonthTransactions.stream()
                .filter(transaction -> "income".equalsIgnoreCase(transaction.getType()))
                .mapToDouble(Transaction::getAmount)
                .sum();

        double totalExpense = currentMonthTransactions.stream()
                .filter(transaction -> "expense".equalsIgnoreCase(transaction.getType()))
                .mapToDouble(Transaction::getAmount)
                .sum();

        return new MonthlySummary(carryForward, totalIncome, totalExpense);
    }

    private static class MonthlySummary {
        private final double carryForward;
        private final double totalExpense;
        private final double totalIncome;

        private MonthlySummary(double carryForward, double totalIncome, double totalExpense) {
            this.carryForward = carryForward;
            this.totalIncome = totalIncome;
            this.totalExpense = totalExpense;
        }

        private double getClosingBalance() {
            return carryForward + totalIncome - totalExpense;
        }
    }

    private static class ReportInsights {
        private final Map<String, Double> expenseByCategory;
        private final Map<String, Double> incomeBySource;
        private final Map<LocalDate, Double> dailyExpenses;
        private final Map<String, Double> weeklyExpenses;
        private final Map<String, Double> budgetTargets;
        private final Map<String, Double> actualSpendByBudget;
        private final List<String> insightLines;
        private final double savingsRate;
        private final double expenseToIncomeRatio;

        private ReportInsights(
                Map<String, Double> expenseByCategory,
                Map<String, Double> incomeBySource,
                Map<LocalDate, Double> dailyExpenses,
                Map<String, Double> weeklyExpenses,
                Map<String, Double> budgetTargets,
                Map<String, Double> actualSpendByBudget,
                List<String> insightLines,
                double savingsRate,
                double expenseToIncomeRatio) {
            this.expenseByCategory = expenseByCategory;
            this.incomeBySource = incomeBySource;
            this.dailyExpenses = dailyExpenses;
            this.weeklyExpenses = weeklyExpenses;
            this.budgetTargets = budgetTargets;
            this.actualSpendByBudget = actualSpendByBudget;
            this.insightLines = insightLines;
            this.savingsRate = savingsRate;
            this.expenseToIncomeRatio = expenseToIncomeRatio;
        }
    }
}
