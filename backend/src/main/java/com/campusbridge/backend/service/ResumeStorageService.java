package com.campusbridge.backend.service;

import com.campusbridge.backend.exception.BadRequestException;
import com.campusbridge.backend.exception.ResourceNotFoundException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Locale;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
public class ResumeStorageService {

    private static final Logger logger = LoggerFactory.getLogger(ResumeStorageService.class);

    public static final long DEFAULT_MAX_FILE_SIZE_BYTES = 5L * 1024L * 1024L;
    public static final String PDF_CONTENT_TYPE = "application/pdf";
    private static final Pattern SAFE_STORAGE_KEY_PATTERN = Pattern.compile("^[a-fA-F0-9-]{36}\\.pdf$");
    private static final byte[] PDF_MAGIC = "%PDF-".getBytes(StandardCharsets.US_ASCII);

    private final Path rootLocation;
    private final long maxFileSizeBytes;

    @Autowired
    public ResumeStorageService(
            @Value("${app.resume.storage-dir:./data/resumes}") String storageDir,
            @Value("${app.resume.max-file-size-bytes:5242880}") long maxFileSizeBytes
    ) {
        String configuredDir = (storageDir != null && !storageDir.isBlank()) ? storageDir.trim() : "./data/resumes";
        this.rootLocation = Paths.get(configuredDir).toAbsolutePath().normalize();
        this.maxFileSizeBytes = maxFileSizeBytes > 0 ? maxFileSizeBytes : DEFAULT_MAX_FILE_SIZE_BYTES;
    }

    public ValidatedPdf validatePdfUpload(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("Please select a PDF file to upload.");
        }

        if (file.getSize() > maxFileSizeBytes) {
            throw new BadRequestException("Resume file size must not exceed 5 MB.");
        }

        String sanitizedFilename = sanitizeDisplayFilename(file.getOriginalFilename());
        if (!sanitizedFilename.toLowerCase(Locale.ROOT).endsWith(".pdf")) {
            throw new BadRequestException("Only PDF (.pdf) resume files are allowed.");
        }

        String rawContentType = file.getContentType();
        if (rawContentType == null || rawContentType.isBlank()) {
            throw new BadRequestException("Resume file must have content type application/pdf.");
        }
        String normalizedContentType = rawContentType.split(";")[0].trim().toLowerCase(Locale.ROOT);
        if (!PDF_CONTENT_TYPE.equals(normalizedContentType)) {
            throw new BadRequestException("Only PDF (application/pdf) files are allowed.");
        }

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException e) {
            throw new BadRequestException("Could not read uploaded resume file.");
        }

        if (bytes.length == 0) {
            throw new BadRequestException("Please select a non-empty PDF file.");
        }

        if (bytes.length > maxFileSizeBytes) {
            throw new BadRequestException("Resume file size must not exceed 5 MB.");
        }

        if (!isValidPdfContent(bytes)) {
            throw new BadRequestException("Invalid or corrupted PDF file content.");
        }

        return new ValidatedPdf(sanitizedFilename, PDF_CONTENT_TYPE, bytes);
    }

    public String store(byte[] content) {
        ensureStorageDirectory();

        String storageKey = UUID.randomUUID() + ".pdf";
        Path destination = resolveSafePath(storageKey);

        Path tempFile = null;
        try {
            tempFile = Files.createTempFile(rootLocation, "upload-", ".tmp");
            Files.write(tempFile, content);
            try {
                Files.move(tempFile, destination, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
            } catch (IOException atomicUnsupported) {
                Files.move(tempFile, destination, StandardCopyOption.REPLACE_EXISTING);
            }
            return storageKey;
        } catch (IOException e) {
            if (tempFile != null) {
                try {
                    Files.deleteIfExists(tempFile);
                } catch (IOException ignored) {
                }
            }
            throw new IllegalStateException("Failed to store resume file safely.", e);
        }
    }

    public Resource loadAsResource(String storageKey) {
        Path target = resolveSafePath(storageKey);
        if (!Files.exists(target) || !Files.isRegularFile(target) || !Files.isReadable(target)) {
            throw new ResourceNotFoundException("Resume file could not be found.");
        }

        try {
            byte[] bytes = Files.readAllBytes(target);
            return new ByteArrayResource(bytes);
        } catch (IOException e) {
            throw new ResourceNotFoundException("Resume file could not be read.");
        }
    }

    public void deleteIfExists(String storageKey) {
        if (storageKey == null || storageKey.isBlank()) {
            return;
        }
        try {
            Path target = resolveSafePath(storageKey);
            Files.deleteIfExists(target);
        } catch (Exception e) {
            logger.warn("Could not remove stored resume file for key {}: {}", storageKey, e.getMessage());
        }
    }

    Path resolveSafePath(String storageKey) {
        if (storageKey == null || !SAFE_STORAGE_KEY_PATTERN.matcher(storageKey).matches()) {
            throw new BadRequestException("Invalid resume storage identifier.");
        }
        Path resolved = rootLocation.resolve(storageKey).normalize();
        if (!resolved.startsWith(rootLocation)) {
            throw new BadRequestException("Invalid resume storage path.");
        }
        return resolved;
    }

    static String sanitizeDisplayFilename(String rawFilename) {
        if (rawFilename == null || rawFilename.isBlank()) {
            throw new BadRequestException("Resume filename is required.");
        }

        String normalized = rawFilename.replace('\\', '/').trim();
        if (normalized.contains("..") || normalized.contains("\0")) {
            throw new BadRequestException("Invalid resume filename.");
        }

        int lastSlash = normalized.lastIndexOf('/');
        String baseName = lastSlash >= 0 ? normalized.substring(lastSlash + 1) : normalized;
        baseName = baseName.replaceAll("[\\p{Cntrl}]", "").trim();

        if (baseName.isEmpty() || ".".equals(baseName) || "..".equals(baseName)) {
            throw new BadRequestException("Invalid resume filename.");
        }

        if (baseName.length() > 255) {
            int dotIndex = baseName.lastIndexOf('.');
            if (dotIndex > 0) {
                String ext = baseName.substring(dotIndex);
                baseName = baseName.substring(0, Math.max(1, 255 - ext.length())) + ext;
            } else {
                baseName = baseName.substring(0, 255);
            }
        }
        return baseName;
    }

    static boolean isValidPdfContent(byte[] bytes) {
        if (bytes == null || bytes.length < 12) {
            return false;
        }

        // Must begin with exact %PDF- magic header
        for (int i = 0; i < PDF_MAGIC.length; i++) {
            if (bytes[i] != PDF_MAGIC[i]) {
                return false;
            }
        }

        // Version digit must be '1' or '2' followed by '.' (e.g. %PDF-1.4, %PDF-2.0)
        if ((bytes[5] != '1' && bytes[5] != '2') || bytes[6] != '.') {
            return false;
        }

        // Verify %%EOF marker in tail window (last 2048 bytes)
        int tailStart = Math.max(0, bytes.length - 2048);
        String tail = new String(bytes, tailStart, bytes.length - tailStart, StandardCharsets.US_ASCII);
        return tail.contains("%%EOF");
    }

    private void ensureStorageDirectory() {
        try {
            Files.createDirectories(rootLocation);
        } catch (IOException e) {
            throw new IllegalStateException("Could not initialize resume storage directory.", e);
        }
    }

    public record ValidatedPdf(String originalFilename, String contentType, byte[] bytes) {
    }
}
