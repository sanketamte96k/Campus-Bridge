package com.campusbridge.backend.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.PropertySource;
import org.springframework.stereotype.Component;

/**
 * Emits a safe startup diagnostic reporting whether Gemini configuration is available
 * and which configuration source supplied it. Never logs any secret value, prefix, suffix, or length.
 */
@Component
public class GeminiConfigDiagnostics {

    private static final Logger logger = LoggerFactory.getLogger(GeminiConfigDiagnostics.class);
    private final ConfigurableEnvironment environment;

    public GeminiConfigDiagnostics(ConfigurableEnvironment environment) {
        this.environment = environment;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void logRuntimeConfiguration() {
        DiagnosticSnapshot snapshot = inspect();
        if (snapshot.apiKeyNonEmpty()) {
            logger.info(
                    "Gemini runtime config check: LLM_API_KEY exists={}, nonEmpty={}, source={}, modelConfigured={}, model={}",
                    snapshot.apiKeyExists(),
                    snapshot.apiKeyNonEmpty(),
                    snapshot.apiKeySource(),
                    snapshot.modelConfigured(),
                    snapshot.model()
            );
        } else {
            logger.warn(
                    "Gemini runtime config check: LLM_API_KEY exists={}, nonEmpty={}, source={}, modelConfigured={}, model={} (AI learning plans will use template fallback)",
                    snapshot.apiKeyExists(),
                    snapshot.apiKeyNonEmpty(),
                    snapshot.apiKeySource(),
                    snapshot.modelConfigured(),
                    snapshot.model()
            );
        }
    }

    public DiagnosticSnapshot inspect() {
        boolean keyExists = false;
        boolean keyNonEmpty = false;
        String sourceName = "none";

        for (PropertySource<?> ps : environment.getPropertySources()) {
            Object raw = ps.getProperty("LLM_API_KEY");
            if (raw == null) {
                raw = ps.getProperty("llm.api-key");
            }
            if (raw != null) {
                String text = raw.toString().trim();
                // Skip unresolved placeholder literals
                if (text.contains("${LLM_API_KEY")) {
                    continue;
                }
                if (!keyExists) {
                    keyExists = true;
                    sourceName = ps.getName();
                }
                if (!text.isEmpty()) {
                    keyNonEmpty = true;
                    sourceName = ps.getName();
                    break;
                }
            }
        }

        String resolvedKey = environment.getProperty("llm.api-key", "");
        if (!keyNonEmpty && !resolvedKey.trim().isEmpty()) {
            keyExists = true;
            keyNonEmpty = true;
        }

        String model = environment.getProperty("llm.model", "").trim();
        boolean modelConfigured = !model.isEmpty();

        return new DiagnosticSnapshot(
                keyExists,
                keyNonEmpty,
                sourceName,
                modelConfigured,
                modelConfigured ? model : "unset"
        );
    }

    public record DiagnosticSnapshot(
            boolean apiKeyExists,
            boolean apiKeyNonEmpty,
            String apiKeySource,
            boolean modelConfigured,
            String model
    ) {
    }
}
