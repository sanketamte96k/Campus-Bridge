package com.campusbridge.backend.config;

import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;
import org.springframework.core.env.SystemEnvironmentPropertySource;
import org.springframework.mock.env.MockEnvironment;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

@DisplayName("GeminiConfigDiagnostics Unit Tests")
class GeminiConfigDiagnosticsTest {

    private static final String FAKE_SECRET = "AIzaSy-super-secret-never-log-me";

    private Logger diagLogger;
    private ListAppender<ILoggingEvent> appender;

    @BeforeEach
    void setUp() {
        diagLogger = (Logger) LoggerFactory.getLogger(GeminiConfigDiagnostics.class);
        appender = new ListAppender<>();
        appender.start();
        diagLogger.addAppender(appender);
    }

    @AfterEach
    void tearDown() {
        if (diagLogger != null && appender != null) {
            diagLogger.detachAppender(appender);
        }
    }

    @Test
    @DisplayName("Reports non-empty LLM_API_KEY and source without leaking secret to logs")
    void shouldReportConfiguredSourceWithoutLeakingSecret() {
        MockEnvironment env = new MockEnvironment();
        env.getPropertySources().addFirst(new SystemEnvironmentPropertySource("dotEnvPropertySource", Map.of(
                "LLM_API_KEY", FAKE_SECRET,
                "LLM_MODEL", "gemini-3.5-flash-lite"
        )));
        env.setProperty("llm.model", "gemini-3.5-flash-lite");

        GeminiConfigDiagnostics diagnostics = new GeminiConfigDiagnostics(env);
        GeminiConfigDiagnostics.DiagnosticSnapshot snapshot = diagnostics.inspect();
        diagnostics.logRuntimeConfiguration();

        assertTrue(snapshot.apiKeyExists());
        assertTrue(snapshot.apiKeyNonEmpty());
        assertEquals("dotEnvPropertySource", snapshot.apiKeySource());
        assertTrue(snapshot.modelConfigured());
        assertEquals("gemini-3.5-flash-lite", snapshot.model());

        assertFalse(appender.list.isEmpty());
        String logMsg = appender.list.get(0).getFormattedMessage();
        assertTrue(logMsg.contains("exists=true"));
        assertTrue(logMsg.contains("nonEmpty=true"));
        assertTrue(logMsg.contains("source=dotEnvPropertySource"));
        assertFalse(logMsg.contains(FAKE_SECRET), "Diagnostic log must NEVER contain API key");
        assertFalse(logMsg.contains("AIzaSy"), "Diagnostic log must NEVER contain API key prefix");
    }

    @Test
    @DisplayName("Reports missing/blank LLM_API_KEY clearly")
    void shouldReportMissingOrBlankApiKey() {
        MockEnvironment env = new MockEnvironment();
        env.setProperty("llm.api-key", "");
        env.setProperty("llm.model", "gemini-3.5-flash-lite");

        GeminiConfigDiagnostics diagnostics = new GeminiConfigDiagnostics(env);
        GeminiConfigDiagnostics.DiagnosticSnapshot snapshot = diagnostics.inspect();
        diagnostics.logRuntimeConfiguration();

        assertFalse(snapshot.apiKeyNonEmpty());
        assertTrue(snapshot.modelConfigured());

        String logMsg = appender.list.get(0).getFormattedMessage();
        assertTrue(logMsg.contains("nonEmpty=false"));
    }
}
