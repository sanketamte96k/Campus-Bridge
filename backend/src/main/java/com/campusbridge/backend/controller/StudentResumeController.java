package com.campusbridge.backend.controller;

import com.campusbridge.backend.dto.ResumeDto;
import com.campusbridge.backend.security.UserPrincipal;
import com.campusbridge.backend.service.ResumeService;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/student/resume")
@PreAuthorize("hasRole('STUDENT')")
public class StudentResumeController {

    private final ResumeService resumeService;

    public StudentResumeController(ResumeService resumeService) {
        this.resumeService = resumeService;
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ResumeDto> uploadResume(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(value = "file", required = false) MultipartFile file
    ) {
        ResumeDto saved = resumeService.uploadOrReplace(principal.getId(), file);
        return ResponseEntity.ok(saved);
    }

    @GetMapping
    public ResponseEntity<ResumeDto> getMyResume(@AuthenticationPrincipal UserPrincipal principal) {
        return resumeService.getMyResume(principal.getId())
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.noContent().build());
    }

    @GetMapping("/download")
    public ResponseEntity<Resource> downloadMyResume(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(defaultValue = "false") boolean inline
    ) {
        ResumeService.ResumeDownload download = resumeService.downloadMyResume(principal.getId());
        return buildPdfResponse(download, inline);
    }

    @DeleteMapping
    public ResponseEntity<Void> deleteMyResume(@AuthenticationPrincipal UserPrincipal principal) {
        resumeService.deleteMyResume(principal.getId());
        return ResponseEntity.noContent().build();
    }

    static ResponseEntity<Resource> buildPdfResponse(ResumeService.ResumeDownload download, boolean inline) {
        ContentDisposition disposition = (inline ? ContentDisposition.inline() : ContentDisposition.attachment())
                .filename(download.metadata().getFileName(), java.nio.charset.StandardCharsets.UTF_8)
                .build();

        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .contentLength(download.metadata().getFileSize())
                .cacheControl(CacheControl.noStore())
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .header("X-Content-Type-Options", "nosniff")
                .body(download.resource());
    }
}
