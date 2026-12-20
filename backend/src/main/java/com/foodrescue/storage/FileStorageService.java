package com.foodrescue.storage;

import com.foodrescue.common.ApiException;
import com.foodrescue.config.AppProperties;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Arrays;
import java.util.Set;
import java.util.UUID;
import org.springframework.core.io.PathResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

/**
 * Stores uploads on local disk under random names. The file type is decided from the file's
 * first bytes (magic numbers), never from the client's file name or Content-Type header.
 */
@Service
public class FileStorageService {
    public enum Area { DONATION_IMAGES, DOCUMENTS }

    public record Stored(String storedName, String contentType, long size) {}

    private static final long MAX_BYTES = 5L * 1024 * 1024;
    private static final Set<String> IMAGE_TYPES = Set.of("image/jpeg", "image/png", "image/webp");
    private static final Set<String> DOCUMENT_TYPES = Set.of("image/jpeg", "image/png", "image/webp", "application/pdf");

    private final Path root;

    public FileStorageService(AppProperties props) throws IOException {
        this.root = Path.of(props.storage().uploadDir()).toAbsolutePath().normalize();
        for (Area a : Area.values()) Files.createDirectories(root.resolve(a.name().toLowerCase()));
    }

    public Stored store(Area area, MultipartFile file) {
        if (file == null || file.isEmpty()) throw ApiException.badRequest("EMPTY_FILE", "The file is empty.");
        if (file.getSize() > MAX_BYTES) throw ApiException.badRequest("FILE_TOO_LARGE", "Files must be 5 MB or smaller.");
        String type;
        try (InputStream in = file.getInputStream()) {
            type = sniff(in.readNBytes(12));
        } catch (IOException e) {
            throw ApiException.badRequest("UNREADABLE_FILE", "The file could not be read.");
        }
        Set<String> allowed = area == Area.DONATION_IMAGES ? IMAGE_TYPES : DOCUMENT_TYPES;
        if (type == null || !allowed.contains(type)) {
            throw ApiException.badRequest("UNSUPPORTED_FILE", area == Area.DONATION_IMAGES
                    ? "Upload a JPEG, PNG or WebP image." : "Upload a PDF, JPEG, PNG or WebP file.");
        }
        String name = UUID.randomUUID() + extension(type);
        Path target = resolve(area, name);
        try (InputStream in = file.getInputStream()) {
            Files.copy(in, target, StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException e) {
            throw new IllegalStateException("Could not store upload", e);
        }
        return new Stored(name, type, file.getSize());
    }

    public Resource load(Area area, String storedName) {
        Path p = resolve(area, storedName);
        if (!Files.isRegularFile(p)) throw ApiException.notFound("File");
        return new PathResource(p);
    }

    public void delete(Area area, String storedName) {
        try {
            Files.deleteIfExists(resolve(area, storedName));
        } catch (IOException ignored) {
            // Orphaned files are harmless; the database row is the source of truth.
        }
    }

    /** Only our own generated names are accepted, which rules out path traversal. */
    private Path resolve(Area area, String storedName) {
        if (storedName == null || !storedName.matches("^[0-9a-f\\-]{36}\\.(jpg|png|webp|pdf)$")) {
            throw ApiException.notFound("File");
        }
        return root.resolve(area.name().toLowerCase()).resolve(storedName);
    }

    static String sniff(byte[] h) {
        if (h.length >= 3 && (h[0] & 0xFF) == 0xFF && (h[1] & 0xFF) == 0xD8 && (h[2] & 0xFF) == 0xFF) return "image/jpeg";
        if (h.length >= 8 && Arrays.equals(Arrays.copyOf(h, 8),
                new byte[]{(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A})) return "image/png";
        if (h.length >= 12 && h[0] == 'R' && h[1] == 'I' && h[2] == 'F' && h[3] == 'F'
                && h[8] == 'W' && h[9] == 'E' && h[10] == 'B' && h[11] == 'P') return "image/webp";
        if (h.length >= 5 && h[0] == '%' && h[1] == 'P' && h[2] == 'D' && h[3] == 'F' && h[4] == '-') return "application/pdf";
        return null;
    }

    private static String extension(String type) {
        return switch (type) {
            case "image/jpeg" -> ".jpg";
            case "image/png" -> ".png";
            case "image/webp" -> ".webp";
            default -> ".pdf";
        };
    }
}
