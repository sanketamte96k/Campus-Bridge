package com.campusbridge.backend.service;

import com.campusbridge.backend.exception.BadRequestException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.core.io.Resource;
import org.springframework.mock.web.MockMultipartFile;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.*;

@DisplayName("ResumeStorageService Unit Tests")
class ResumeStorageServiceTest {

    @TempDir
    Path tempDir;

    private ResumeStorageService storageService;

    @BeforeEach
    void setUp() {
        storageService = new ResumeStorageService(tempDir.toString(), 5L * 1024L * 1024L);
    }

    static byte[] validPdfBytes() {
        return ("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<<>>\n%%EOF").getBytes(StandardCharsets.US_ASCII);
    }

    @Test
    @DisplayName("Accepts valid PDF and stores with UUID storage key outside web root")
    void shouldValidateAndStoreValidPdf() {
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "Alex_Rivera_Resume.pdf",
                "application/pdf",
                validPdfBytes()
        );

        ResumeStorageService.ValidatedPdf validated = storageService.validatePdfUpload(file);
        assertEquals("Alex_Rivera_Resume.pdf", validated.originalFilename());
        assertEquals("application/pdf", validated.contentType());

        String key = storageService.store(validated.bytes());
        assertTrue(key.endsWith(".pdf"));
        assertNotEquals("Alex_Rivera_Resume.pdf", key);
        assertTrue(Files.exists(tempDir.resolve(key)));

        Resource loaded = storageService.loadAsResource(key);
        assertTrue(loaded.exists());

        storageService.deleteIfExists(key);
        assertFalse(Files.exists(tempDir.resolve(key)));
    }

    @Test
    @DisplayName("Rejects missing or empty file")
    void shouldRejectMissingOrEmptyFile() {
        assertThrows(BadRequestException.class, () -> storageService.validatePdfUpload(null));

        MockMultipartFile empty = new MockMultipartFile("file", "empty.pdf", "application/pdf", new byte[0]);
        assertThrows(BadRequestException.class, () -> storageService.validatePdfUpload(empty));
    }

    @Test
    @DisplayName("Rejects non-PDF extension, non-PDF MIME type, and spoofed PDF bytes")
    void shouldRejectInvalidFileTypesAndSpoofedContent() {
        MockMultipartFile txtExt = new MockMultipartFile("file", "notes.txt", "application/pdf", validPdfBytes());
        assertThrows(BadRequestException.class, () -> storageService.validatePdfUpload(txtExt));

        MockMultipartFile htmlMime = new MockMultipartFile("file", "resume.pdf", "text/html", validPdfBytes());
        assertThrows(BadRequestException.class, () -> storageService.validatePdfUpload(htmlMime));

        MockMultipartFile fakePdfBytes = new MockMultipartFile(
                "file",
                "malware.pdf",
                "application/pdf",
                "MZ\u0000not a real pdf".getBytes(StandardCharsets.UTF_8)
        );
        assertThrows(BadRequestException.class, () -> storageService.validatePdfUpload(fakePdfBytes));
    }

    @Test
    @DisplayName("Rejects files larger than 5 MB")
    void shouldRejectFileLargerThan5Mb() {
        byte[] oversized = new byte[5 * 1024 * 1024 + 1];
        byte[] header = "%PDF-1.4\n".getBytes(StandardCharsets.US_ASCII);
        byte[] footer = "\n%%EOF".getBytes(StandardCharsets.US_ASCII);
        System.arraycopy(header, 0, oversized, 0, header.length);
        System.arraycopy(footer, 0, oversized, oversized.length - footer.length, footer.length);

        MockMultipartFile bigFile = new MockMultipartFile("file", "large.pdf", "application/pdf", oversized);
        BadRequestException ex = assertThrows(BadRequestException.class, () -> storageService.validatePdfUpload(bigFile));
        assertTrue(ex.getMessage().contains("5 MB"));
    }

    @Test
    @DisplayName("Rejects path traversal in filename or storage key")
    void shouldPreventPathTraversal() {
        MockMultipartFile traversal = new MockMultipartFile("file", "../../evil.pdf", "application/pdf", validPdfBytes());
        assertThrows(BadRequestException.class, () -> storageService.validatePdfUpload(traversal));

        assertThrows(BadRequestException.class, () -> storageService.resolveSafePath("../secret.pdf"));
        assertThrows(BadRequestException.class, () -> storageService.resolveSafePath("not-a-uuid.pdf"));
    }
}
