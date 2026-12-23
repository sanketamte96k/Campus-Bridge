package com.campusbridge.backend.client;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.net.SocketTimeoutException;
import java.net.http.HttpTimeoutException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeoutException;

@Component
public class GeminiLlmClient implements LlmClient {

    private static final Logger logger = LoggerFactory.getLogger(GeminiLlmClient.class);
    private static final String DEFAULT_MODEL = "gemini-3.5-flash-lite";
    private static final String DEFAULT_BASE_URL = "https://generativelanguage.googleapis.com";
    private static final long DEFAULT_RETRY_BACKOFF_MS = 1000L;

    private final String apiKey;
    private final String model;
    private final String baseUrl;
    private final int timeoutMs;
    private final long retryBackoffMs;
    private final RestClient restClient;
    private final ObjectMapper objectMapper;

    @Autowired
    public GeminiLlmClient(
            @Value("${llm.api-key:}") String apiKey,
            @Value("${llm.model:" + DEFAULT_MODEL + "}") String model,
            @Value("${llm.base-url:" + DEFAULT_BASE_URL + "}") String baseUrl,
            @Value("${llm.timeout-ms:25000}") int timeoutMs,
            ObjectMapper objectMapper
    ) {
        this.apiKey = apiKey != null ? apiKey.trim() : "";
        this.model = normalizeModel(model);
        this.baseUrl = normalizeBaseUrl(baseUrl);
        this.timeoutMs = timeoutMs > 0 ? timeoutMs : 25000;
        this.retryBackoffMs = DEFAULT_RETRY_BACKOFF_MS;
        this.objectMapper = objectMapper != null ? objectMapper : new ObjectMapper();

        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(this.timeoutMs);
        requestFactory.setReadTimeout(this.timeoutMs);

        this.restClient = RestClient.builder()
                .requestFactory(requestFactory)
                .build();
    }

    // Constructor for testing with custom RestClient (no backoff sleep by default)
    public GeminiLlmClient(String apiKey, String model, String baseUrl, int timeoutMs, RestClient restClient, ObjectMapper objectMapper) {
        this(apiKey, model, baseUrl, timeoutMs, 0L, restClient, objectMapper);
    }

    public GeminiLlmClient(String apiKey, String model, String baseUrl, int timeoutMs, long retryBackoffMs, RestClient restClient, ObjectMapper objectMapper) {
        this.apiKey = apiKey != null ? apiKey.trim() : "";
        this.model = normalizeModel(model);
        this.baseUrl = normalizeBaseUrl(baseUrl);
        this.timeoutMs = timeoutMs > 0 ? timeoutMs : 25000;
        this.retryBackoffMs = Math.max(0L, retryBackoffMs);
        this.restClient = restClient;
        this.objectMapper = objectMapper != null ? objectMapper : new ObjectMapper();
    }

    private static String normalizeModel(String rawModel) {
        if (rawModel == null || rawModel.isBlank()) {
            return DEFAULT_MODEL;
        }
        String trimmed = rawModel.trim();
        if (trimmed.startsWith("models/")) {
            trimmed = trimmed.substring("models/".length()).trim();
        }
        return trimmed.isEmpty() ? DEFAULT_MODEL : trimmed;
    }

    private static String normalizeBaseUrl(String rawBaseUrl) {
        if (rawBaseUrl == null || rawBaseUrl.isBlank()) {
            return DEFAULT_BASE_URL;
        }
        return rawBaseUrl.trim().replaceAll("/+$", "");
    }

    @Override
    public String generate(String systemInstruction, String userJson) {
        if (apiKey.isBlank()) {
            throw new LlmClientException(LlmErrorCategory.GEMINI_API_KEY_MISSING, "LLM_API_KEY is not configured");
        }

        long startMs = System.currentTimeMillis();
        logger.info("Gemini request started (model={})", model);

        try {
            String extracted = executeWithRetry(systemInstruction, userJson, startMs);
            logger.info("Gemini response parsed successfully (model={}, chars={})", model, extracted.length());
            return extracted;
        } catch (LlmClientException ex) {
            long latencyMs = System.currentTimeMillis() - startMs;
            logger.warn("Gemini request failed (category={}, status={}, model={}, latencyMs={}, detail={})",
                    ex.getCategory(),
                    ex.getHttpStatus() != null ? ex.getHttpStatus() : "n/a",
                    model,
                    latencyMs,
                    sanitizeText(ex.getMessage()));
            throw ex;
        } catch (Exception ex) {
            long latencyMs = System.currentTimeMillis() - startMs;
            LlmClientException classified = classifyException(ex);
            logger.warn("Gemini request failed (category={}, status={}, model={}, latencyMs={}, detail={})",
                    classified.getCategory(),
                    classified.getHttpStatus() != null ? classified.getHttpStatus() : "n/a",
                    model,
                    latencyMs,
                    sanitizeText(classified.getMessage()));
            throw classified;
        }
    }

    private String executeWithRetry(String systemInstruction, String userJson, long startMs) {
        try {
            return callGemini(systemInstruction, userJson, startMs);
        } catch (RestClientResponseException ex) {
            int statusCode = ex.getStatusCode().value();
            if (statusCode == 429 || (statusCode >= 500 && statusCode < 600)) {
                logger.warn("Gemini API responded with status {} (model={}). Retrying once...", statusCode, model);
                if (retryBackoffMs > 0) {
                    try {
                        Thread.sleep(retryBackoffMs);
                    } catch (InterruptedException ie) {
                        Thread.currentThread().interrupt();
                        throw new LlmClientException(LlmErrorCategory.GEMINI_NETWORK_ERROR, statusCode, "Interrupted during retry backoff", ie);
                    }
                }
                return callGemini(systemInstruction, userJson, startMs);
            }
            throw ex;
        }
    }

    private String callGemini(String systemInstruction, String userJson, long startMs) {
        String endpointUrl = baseUrl + "/v1beta/models/" + model + ":generateContent";
        Map<String, Object> requestBody = buildRequestBody(systemInstruction, userJson);

        String responseJson = restClient.post()
                .uri(endpointUrl)
                .header("x-goog-api-key", apiKey)
                .contentType(MediaType.APPLICATION_JSON)
                .accept(MediaType.APPLICATION_JSON)
                .body(requestBody)
                .retrieve()
                .body(String.class);

        long latencyMs = System.currentTimeMillis() - startMs;
        logger.info("Gemini response received (model={}, status=200, latencyMs={})", model, latencyMs);

        return extractCandidateText(responseJson);
    }

    private Map<String, Object> buildRequestBody(String systemInstruction, String userJson) {
        Map<String, Object> stepSchemaProperties = new LinkedHashMap<>();
        stepSchemaProperties.put("skill", Map.of("type", "STRING"));
        stepSchemaProperties.put("whyItMatters", Map.of("type", "STRING"));
        stepSchemaProperties.put("practiceIdeas", Map.of(
                "type", "ARRAY",
                "items", Map.of("type", "STRING")
        ));
        stepSchemaProperties.put("estimatedHours", Map.of("type", "INTEGER"));

        Map<String, Object> stepSchema = new LinkedHashMap<>();
        stepSchema.put("type", "OBJECT");
        stepSchema.put("properties", stepSchemaProperties);
        stepSchema.put("required", List.of("skill", "whyItMatters", "practiceIdeas", "estimatedHours"));

        Map<String, Object> rootSchemaProperties = new LinkedHashMap<>();
        rootSchemaProperties.put("summary", Map.of("type", "STRING"));
        rootSchemaProperties.put("steps", Map.of(
                "type", "ARRAY",
                "items", stepSchema
        ));

        Map<String, Object> responseSchema = new LinkedHashMap<>();
        responseSchema.put("type", "OBJECT");
        responseSchema.put("properties", rootSchemaProperties);
        responseSchema.put("required", List.of("summary", "steps"));

        Map<String, Object> generationConfig = new LinkedHashMap<>();
        generationConfig.put("responseMimeType", "application/json");
        generationConfig.put("responseSchema", responseSchema);
        generationConfig.put("temperature", 0.3);

        Map<String, Object> requestBody = new LinkedHashMap<>();
        requestBody.put("systemInstruction", Map.of(
                "parts", List.of(Map.of("text", systemInstruction != null ? systemInstruction : ""))
        ));
        requestBody.put("contents", List.of(
                Map.of(
                        "role", "user",
                        "parts", List.of(Map.of("text", userJson != null ? userJson : "{}"))
                )
        ));
        requestBody.put("generationConfig", generationConfig);
        return requestBody;
    }

    private String extractCandidateText(String responseJson) {
        if (responseJson == null || responseJson.isBlank()) {
            throw new LlmClientException(LlmErrorCategory.GEMINI_INVALID_RESPONSE, "Empty response from Gemini API");
        }

        try {
            JsonNode root = objectMapper.readTree(responseJson);
            JsonNode candidates = root.path("candidates");
            if (candidates.isMissingNode() || !candidates.isArray() || candidates.isEmpty()) {
                String blockReason = root.path("promptFeedback").path("blockReason").asText("").trim();
                String detail = blockReason.isEmpty()
                        ? "No candidate returned by Gemini API"
                        : "Gemini response blocked (" + blockReason + ")";
                throw new LlmClientException(LlmErrorCategory.GEMINI_INVALID_RESPONSE, detail);
            }

            JsonNode firstCandidate = candidates.get(0);
            JsonNode parts = firstCandidate.path("content").path("parts");
            if (parts.isMissingNode() || !parts.isArray() || parts.isEmpty()) {
                String finishReason = firstCandidate.path("finishReason").asText("").trim();
                String detail = finishReason.isEmpty()
                        ? "No content parts found in Gemini response candidate"
                        : "No content parts returned (finishReason=" + finishReason + ")";
                throw new LlmClientException(LlmErrorCategory.GEMINI_INVALID_RESPONSE, detail);
            }

            StringBuilder combined = new StringBuilder();
            for (JsonNode part : parts) {
                if (part.path("thought").asBoolean(false)) {
                    continue;
                }
                JsonNode textNode = part.path("text");
                if (textNode.isTextual()) {
                    combined.append(textNode.asText());
                }
            }

            String text = stripMarkdownCodeFences(combined.toString());
            if (text.isBlank()) {
                throw new LlmClientException(LlmErrorCategory.GEMINI_INVALID_RESPONSE, "No text content found in Gemini response candidate");
            }

            return text;
        } catch (LlmClientException ex) {
            throw ex;
        } catch (Exception e) {
            throw new LlmClientException(LlmErrorCategory.GEMINI_INVALID_RESPONSE, null,
                    "Failed to parse Gemini response payload: " + sanitizeText(e.getMessage()), e);
        }
    }

    private static String stripMarkdownCodeFences(String raw) {
        if (raw == null) {
            return "";
        }
        String trimmed = raw.trim();
        if (trimmed.startsWith("```")) {
            int firstNewline = trimmed.indexOf('\n');
            if (firstNewline != -1) {
                trimmed = trimmed.substring(firstNewline + 1);
            } else {
                trimmed = trimmed.replaceFirst("^```[a-zA-Z0-9]*", "");
            }
            if (trimmed.endsWith("```")) {
                trimmed = trimmed.substring(0, trimmed.length() - 3);
            }
            return trimmed.trim();
        }
        return trimmed;
    }

    private LlmClientException classifyException(Exception ex) {
        if (ex instanceof RestClientResponseException responseEx) {
            int status = responseEx.getStatusCode().value();
            String body = responseEx.getResponseBodyAsString();
            String lowerBody = body != null ? body.toLowerCase() : "";

            if (status == 401 || status == 403) {
                return new LlmClientException(LlmErrorCategory.GEMINI_AUTH_FAILED, status,
                        "Gemini authentication failed (HTTP " + status + ")", ex);
            }
            if (status == 404) {
                return new LlmClientException(LlmErrorCategory.GEMINI_MODEL_UNAVAILABLE, status,
                        "Configured Gemini model unavailable or not found (HTTP 404)", ex);
            }
            if (status == 400) {
                if (lowerBody.contains("api key") || lowerBody.contains("api_key_invalid")) {
                    return new LlmClientException(LlmErrorCategory.GEMINI_AUTH_FAILED, status,
                            "Gemini API key rejected (HTTP 400)", ex);
                }
                if (lowerBody.contains("model") && (lowerBody.contains("not found") || lowerBody.contains("not supported") || lowerBody.contains("invalid"))) {
                    return new LlmClientException(LlmErrorCategory.GEMINI_MODEL_UNAVAILABLE, status,
                            "Configured Gemini model invalid or unsupported (HTTP 400)", ex);
                }
                return new LlmClientException(LlmErrorCategory.GEMINI_INVALID_RESPONSE, status,
                        "Gemini rejected request payload (HTTP 400)", ex);
            }
            if (status == 429) {
                return new LlmClientException(LlmErrorCategory.GEMINI_RATE_LIMITED, status,
                        "Gemini API rate limit exceeded (HTTP 429)", ex);
            }
            if (status >= 500) {
                return new LlmClientException(LlmErrorCategory.GEMINI_NETWORK_ERROR, status,
                        "Gemini server error (HTTP " + status + ")", ex);
            }
            return new LlmClientException(LlmErrorCategory.GEMINI_INVALID_RESPONSE, status,
                    "Unexpected Gemini HTTP status " + status, ex);
        }

        if (isTimeoutException(ex)) {
            return new LlmClientException(LlmErrorCategory.GEMINI_TIMEOUT, null,
                    "Gemini request timed out after " + timeoutMs + "ms", ex);
        }

        if (ex instanceof ResourceAccessException) {
            return new LlmClientException(LlmErrorCategory.GEMINI_NETWORK_ERROR, null,
                    "Gemini network connection failed: " + sanitizeText(ex.getMessage()), ex);
        }

        return new LlmClientException(LlmErrorCategory.GEMINI_NETWORK_ERROR, null,
                "Gemini request failed: " + sanitizeText(ex.getMessage()), ex);
    }

    private static boolean isTimeoutException(Throwable throwable) {
        Throwable current = throwable;
        while (current != null) {
            if (current instanceof SocketTimeoutException
                    || current instanceof HttpTimeoutException
                    || current instanceof TimeoutException) {
                return true;
            }
            String msg = current.getMessage();
            if (msg != null && msg.toLowerCase().contains("timed out")) {
                return true;
            }
            current = current.getCause();
        }
        return false;
    }

    private String sanitizeText(String text) {
        if (text == null) {
            return "unknown error";
        }
        String sanitized = text;
        if (!apiKey.isBlank()) {
            sanitized = sanitized.replace(apiKey, "[REDACTED]");
        }
        sanitized = sanitized.replaceAll("([?&]key=)[^&\\s]+", "$1[REDACTED]");
        return sanitized;
    }
}
