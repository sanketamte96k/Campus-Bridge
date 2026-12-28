package com.campusbridge.backend.client;

import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.net.SocketTimeoutException;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.client.ExpectedCount.times;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

@DisplayName("GeminiLlmClient Unit Tests")
class GeminiLlmClientTest {

    private static final String FAKE_KEY = "AIzaSy-test-secret-key-do-not-leak";
    private static final String BASE_URL = "https://generativelanguage.googleapis.com";
    private static final String MODEL = "gemini-3.5-flash-lite";

    private MockRestServiceServer mockServer;
    private RestClient restClient;
    private ObjectMapper objectMapper;
    private ListAppender<ILoggingEvent> logAppender;
    private Logger clientLogger;

    @BeforeEach
    void setUp() {
        RestClient.Builder builder = RestClient.builder();
        mockServer = MockRestServiceServer.bindTo(builder).build();
        restClient = builder.build();
        objectMapper = new ObjectMapper();

        clientLogger = (Logger) LoggerFactory.getLogger(GeminiLlmClient.class);
        logAppender = new ListAppender<>();
        logAppender.start();
        clientLogger.addAppender(logAppender);
    }

    @AfterEach
    void tearDown() {
        if (clientLogger != null && logAppender != null) {
            clientLogger.detachAppender(logAppender);
        }
    }

    @Test
    @DisplayName("Successful Gemini API call sends x-goog-api-key header, structured schema, and extracts JSON text")
    void shouldCallGeminiAndExtractText() throws Exception {
        String innerJson = """
                {"summary":"Learn Docker basics.","steps":[{"skill":"Docker","whyItMatters":"Used in prod","practiceIdeas":["Build image"],"estimatedHours":8}]}
                """;
        String apiResponse = objectMapper.writeValueAsString(
                java.util.Map.of("candidates", List.of(
                        java.util.Map.of("content", java.util.Map.of("parts", List.of(
                                java.util.Map.of("text", "Thought...", "thought", true),
                                java.util.Map.of("text", innerJson)
                        )))
                ))
        );

        mockServer.expect(requestTo(BASE_URL + "/v1beta/models/" + MODEL + ":generateContent"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("x-goog-api-key", FAKE_KEY))
                .andExpect(content().contentType(MediaType.APPLICATION_JSON))
                .andExpect(request -> {
                    JsonNode body = objectMapper.readTree(request.getBody().toString());
                    assertTrue(body.has("systemInstruction"));
                    assertTrue(body.has("contents"));
                    assertEquals("application/json", body.path("generationConfig").path("responseMimeType").asText());
                    assertEquals("OBJECT", body.path("generationConfig").path("responseSchema").path("type").asText());
                })
                .andRespond(withSuccess(apiResponse, MediaType.APPLICATION_JSON));

        GeminiLlmClient client = new GeminiLlmClient(FAKE_KEY, MODEL, BASE_URL, 15000, restClient, objectMapper);
        String result = client.generate("System rules", "{\"missingSkills\":[\"Docker\"]}");

        mockServer.verify();
        assertEquals(innerJson.trim(), result.trim());
        assertNoSecretInLogs();
    }

    @Test
    @DisplayName("Blank API key throws GEMINI_API_KEY_MISSING without network call")
    void shouldFailFastWhenApiKeyMissing() {
        GeminiLlmClient client = new GeminiLlmClient("  ", MODEL, BASE_URL, 15000, restClient, objectMapper);

        LlmClientException ex = assertThrows(LlmClientException.class,
                () -> client.generate("System", "{}"));

        assertEquals(LlmErrorCategory.GEMINI_API_KEY_MISSING, ex.getCategory());
        mockServer.verify();
    }

    @Test
    @DisplayName("HTTP 401 or 403 maps to GEMINI_AUTH_FAILED and never leaks API key")
    void shouldClassifyAuthFailure() {
        mockServer.expect(requestTo(BASE_URL + "/v1beta/models/" + MODEL + ":generateContent"))
                .andRespond(withStatus(HttpStatus.UNAUTHORIZED)
                        .body("{\"error\":{\"message\":\"API key invalid: " + FAKE_KEY + "\"}}")
                        .contentType(MediaType.APPLICATION_JSON));

        GeminiLlmClient client = new GeminiLlmClient(FAKE_KEY, MODEL, BASE_URL, 15000, restClient, objectMapper);
        LlmClientException ex = assertThrows(LlmClientException.class,
                () -> client.generate("System", "{}"));

        assertEquals(LlmErrorCategory.GEMINI_AUTH_FAILED, ex.getCategory());
        assertEquals(401, ex.getHttpStatus());
        assertFalse(ex.getMessage().contains(FAKE_KEY));
        assertNoSecretInLogs();
    }

    @Test
    @DisplayName("HTTP 404 maps to GEMINI_MODEL_UNAVAILABLE without retrying")
    void shouldClassifyUnsupportedModel404() {
        mockServer.expect(times(1), requestTo(BASE_URL + "/v1beta/models/nonexistent-model:generateContent"))
                .andRespond(withStatus(HttpStatus.NOT_FOUND)
                        .body("{\"error\":{\"message\":\"models/nonexistent-model is not found\"}}")
                        .contentType(MediaType.APPLICATION_JSON));

        GeminiLlmClient client = new GeminiLlmClient(FAKE_KEY, "models/nonexistent-model", BASE_URL, 15000, restClient, objectMapper);
        LlmClientException ex = assertThrows(LlmClientException.class,
                () -> client.generate("System", "{}"));

        assertEquals(LlmErrorCategory.GEMINI_MODEL_UNAVAILABLE, ex.getCategory());
        assertEquals(404, ex.getHttpStatus());
        mockServer.verify();
    }

    @Test
    @DisplayName("HTTP 429 retries once and throws GEMINI_RATE_LIMITED if still throttled")
    void shouldRetryOnceOn429AndClassifyRateLimit() {
        mockServer.expect(times(2), requestTo(BASE_URL + "/v1beta/models/" + MODEL + ":generateContent"))
                .andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS)
                        .body("{\"error\":{\"message\":\"Quota exceeded\"}}")
                        .contentType(MediaType.APPLICATION_JSON));

        GeminiLlmClient client = new GeminiLlmClient(FAKE_KEY, MODEL, BASE_URL, 15000, 0L, restClient, objectMapper);
        LlmClientException ex = assertThrows(LlmClientException.class,
                () -> client.generate("System", "{}"));

        assertEquals(LlmErrorCategory.GEMINI_RATE_LIMITED, ex.getCategory());
        assertEquals(429, ex.getHttpStatus());
        mockServer.verify();
        assertNoSecretInLogs();
    }

    @Test
    @DisplayName("HTTP 429 succeeds on retry when second attempt returns 200")
    void shouldSucceedOnRetryAfter429() throws Exception {
        String apiResponse = objectMapper.writeValueAsString(
                java.util.Map.of("candidates", List.of(
                        java.util.Map.of("content", java.util.Map.of("parts", List.of(
                                java.util.Map.of("text", "{\"summary\":\"ok\",\"steps\":[]}")
                        )))
                ))
        );

        mockServer.expect(requestTo(BASE_URL + "/v1beta/models/" + MODEL + ":generateContent"))
                .andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));
        mockServer.expect(requestTo(BASE_URL + "/v1beta/models/" + MODEL + ":generateContent"))
                .andRespond(withSuccess(apiResponse, MediaType.APPLICATION_JSON));

        GeminiLlmClient client = new GeminiLlmClient(FAKE_KEY, MODEL, BASE_URL, 15000, 0L, restClient, objectMapper);
        String result = client.generate("System", "{}");

        assertEquals("{\"summary\":\"ok\",\"steps\":[]}", result);
        mockServer.verify();
    }

    @Test
    @DisplayName("SocketTimeoutException maps to GEMINI_TIMEOUT")
    void shouldClassifyTimeout() {
        mockServer.expect(requestTo(BASE_URL + "/v1beta/models/" + MODEL + ":generateContent"))
                .andRespond(request -> {
                    throw new ResourceAccessException("I/O error: Read timed out", new SocketTimeoutException("Read timed out"));
                });

        GeminiLlmClient client = new GeminiLlmClient(FAKE_KEY, MODEL, BASE_URL, 15000, restClient, objectMapper);
        LlmClientException ex = assertThrows(LlmClientException.class,
                () -> client.generate("System", "{}"));

        assertEquals(LlmErrorCategory.GEMINI_TIMEOUT, ex.getCategory());
        assertNoSecretInLogs();
    }

    @Test
    @DisplayName("Invalid outer JSON or empty response maps to GEMINI_INVALID_RESPONSE")
    void shouldClassifyInvalidAndEmptyResponses() {
        mockServer.expect(requestTo(BASE_URL + "/v1beta/models/" + MODEL + ":generateContent"))
                .andRespond(withSuccess("not-json-at-all", MediaType.APPLICATION_JSON));

        mockServer.expect(requestTo(BASE_URL + "/v1beta/models/" + MODEL + ":generateContent"))
                .andRespond(withSuccess("", MediaType.APPLICATION_JSON));

        mockServer.expect(requestTo(BASE_URL + "/v1beta/models/" + MODEL + ":generateContent"))
                .andRespond(withSuccess("{\"candidates\":[{\"content\":{\"parts\":[]}}]}", MediaType.APPLICATION_JSON));

        GeminiLlmClient client = new GeminiLlmClient(FAKE_KEY, MODEL, BASE_URL, 15000, restClient, objectMapper);

        LlmClientException ex1 = assertThrows(LlmClientException.class, () -> client.generate("System", "{}"));
        LlmClientException ex2 = assertThrows(LlmClientException.class, () -> client.generate("System", "{}"));
        LlmClientException ex3 = assertThrows(LlmClientException.class, () -> client.generate("System", "{}"));

        assertEquals(LlmErrorCategory.GEMINI_INVALID_RESPONSE, ex1.getCategory());
        assertEquals(LlmErrorCategory.GEMINI_INVALID_RESPONSE, ex2.getCategory());
        assertEquals(LlmErrorCategory.GEMINI_INVALID_RESPONSE, ex3.getCategory());
        mockServer.verify();
    }

    @Test
    @DisplayName("Strips optional markdown JSON fences around valid JSON candidate text")
    void shouldStripMarkdownCodeFences() throws Exception {
        String fenced = "```json\n{\"summary\":\"ok\",\"steps\":[]}\n```";
        String apiResponse = objectMapper.writeValueAsString(
                java.util.Map.of("candidates", List.of(
                        java.util.Map.of("content", java.util.Map.of("parts", List.of(
                                java.util.Map.of("text", fenced)
                        )))
                ))
        );

        mockServer.expect(requestTo(BASE_URL + "/v1beta/models/" + MODEL + ":generateContent"))
                .andRespond(withSuccess(apiResponse, MediaType.APPLICATION_JSON));

        GeminiLlmClient client = new GeminiLlmClient(FAKE_KEY, MODEL, BASE_URL, 15000, restClient, objectMapper);
        String result = client.generate("System", "{}");

        assertEquals("{\"summary\":\"ok\",\"steps\":[]}", result);
    }

    private void assertNoSecretInLogs() {
        for (ILoggingEvent event : logAppender.list) {
            String msg = event.getFormattedMessage();
            assertFalse(msg.contains(FAKE_KEY), "Log must never contain API key: " + msg);
            assertFalse(msg.contains("?key="), "Log must never contain query key parameter: " + msg);
        }
    }
}
