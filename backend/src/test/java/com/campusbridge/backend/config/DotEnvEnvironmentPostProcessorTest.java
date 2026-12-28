package com.campusbridge.backend.config;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.core.env.MapPropertySource;
import org.springframework.core.env.StandardEnvironment;
import org.springframework.mock.env.MockEnvironment;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

@DisplayName("DotEnvEnvironmentPostProcessor Unit Tests")
class DotEnvEnvironmentPostProcessorTest {

    @TempDir
    Path tempDir;

    @Test
    @DisplayName("Loads valid LLM_API_KEY and LLM_MODEL from .env, stripping UTF-8 BOM and quotes")
    void shouldLoadValidEnvVariablesWithBomAndQuotes() throws Exception {
        Path envFile = tempDir.resolve(".env");
        String content = "\uFEFFLLM_API_KEY=\"fake-test-gemini-key-value\"\n" +
                "LLM_MODEL='gemini-3.5-flash-lite'\n" +
                "SPRING_PROFILES_ACTIVE=dev\n";
        Files.writeString(envFile, content, StandardCharsets.UTF_8);

        MockEnvironment env = new MockEnvironment();
        DotEnvEnvironmentPostProcessor.loadDotEnvIntoEnvironment(env, envFile);

        assertEquals("fake-test-gemini-key-value", env.getProperty("LLM_API_KEY"));
        assertEquals("gemini-3.5-flash-lite", env.getProperty("LLM_MODEL"));
        // Relaxed binding via SystemEnvironmentPropertySource also maps SPRING_PROFILES_ACTIVE -> spring.profiles.active
        assertEquals("dev", env.getProperty("spring.profiles.active"));
    }

    @Test
    @DisplayName("Handles blank LLM_API_KEY cleanly without crashing")
    void shouldLoadBlankApiKeyAsEmptyString() throws Exception {
        Path envFile = tempDir.resolve(".env");
        Files.writeString(envFile, "LLM_API_KEY=   \nLLM_MODEL=gemini-3.5-flash-lite\n", StandardCharsets.UTF_8);

        MockEnvironment env = new MockEnvironment();
        DotEnvEnvironmentPostProcessor.loadDotEnvIntoEnvironment(env, envFile);

        assertEquals("", env.getProperty("LLM_API_KEY"));
        assertEquals("gemini-3.5-flash-lite", env.getProperty("LLM_MODEL"));
    }

    @Test
    @DisplayName("Missing .env or missing LLM_API_KEY leaves property unresolved/null")
    void shouldHandleMissingApiKeyOrMissingFile() throws Exception {
        Path missingFile = tempDir.resolve(".env.nonexistent");
        MockEnvironment env1 = new MockEnvironment();
        DotEnvEnvironmentPostProcessor.loadDotEnvIntoEnvironment(env1, missingFile);
        assertNull(env1.getProperty("LLM_API_KEY"));

        Path envWithoutKey = tempDir.resolve(".env");
        Files.writeString(envWithoutKey, "LLM_MODEL=gemini-3.5-flash-lite\n", StandardCharsets.UTF_8);
        MockEnvironment env2 = new MockEnvironment();
        DotEnvEnvironmentPostProcessor.loadDotEnvIntoEnvironment(env2, envWithoutKey);
        assertNull(env2.getProperty("LLM_API_KEY"));
    }

    @Test
    @DisplayName("OS systemEnvironment overrides values loaded from .env")
    void shouldPreserveOsEnvPrecedenceOverDotEnv() throws Exception {
        Path envFile = tempDir.resolve(".env");
        Files.writeString(envFile, "LLM_API_KEY=dotenv-key\nLLM_MODEL=gemini-3.5-flash-lite\n", StandardCharsets.UTF_8);

        StandardEnvironment env = new StandardEnvironment();
        env.getPropertySources().replace(
                StandardEnvironment.SYSTEM_ENVIRONMENT_PROPERTY_SOURCE_NAME,
                new MapPropertySource(
                        StandardEnvironment.SYSTEM_ENVIRONMENT_PROPERTY_SOURCE_NAME,
                        Map.of("LLM_API_KEY", "os-env-override-key")
                )
        );

        DotEnvEnvironmentPostProcessor.loadDotEnvIntoEnvironment(env, envFile);

        assertEquals("os-env-override-key", env.getProperty("LLM_API_KEY"));
        assertEquals("gemini-3.5-flash-lite", env.getProperty("LLM_MODEL"));
    }
}
