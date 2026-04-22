package com.expense.controller;

import java.io.IOException;
import java.time.YearMonth;

import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.expense.service.ReportService;

@RestController
@RequestMapping("/reports")
@CrossOrigin(origins = "*")
public class ReportController {

    private final ReportService reportService;

    public ReportController(ReportService reportService) {
        this.reportService = reportService;
    }

    @GetMapping("/pdf")
    public ResponseEntity<byte[]> downloadPdf(
            @RequestParam Long userId,
            @RequestParam String month,
            @RequestParam(defaultValue = "false") boolean download) throws IOException {
        YearMonth reportMonth = YearMonth.parse(month);
        byte[] file = reportService.generatePdfReport(userId, reportMonth);
        return ResponseEntity.ok()
                .headers(buildHeaders(
                        reportService.buildPdfFileName(reportMonth),
                        download,
                        MediaType.APPLICATION_PDF))
                .body(file);
    }

    @GetMapping("/excel")
    public ResponseEntity<byte[]> downloadExcel(
            @RequestParam Long userId,
            @RequestParam String month,
            @RequestParam(defaultValue = "false") boolean download) throws IOException {
        YearMonth reportMonth = YearMonth.parse(month);
        byte[] file = reportService.generateExcelReport(userId, reportMonth);
        MediaType excelType = MediaType.parseMediaType(
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        return ResponseEntity.ok()
                .headers(buildHeaders(
                        reportService.buildExcelFileName(reportMonth),
                        download,
                        excelType))
                .body(file);
    }

    private HttpHeaders buildHeaders(String fileName, boolean download, MediaType contentType) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(contentType);
        headers.setContentDisposition(ContentDisposition.builder(download ? "attachment" : "inline")
                .filename(fileName)
                .build());
        return headers;
    }
}
