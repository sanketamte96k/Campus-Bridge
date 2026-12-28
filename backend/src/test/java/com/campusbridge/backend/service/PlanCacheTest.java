package com.campusbridge.backend.service;

import com.campusbridge.backend.dto.LearningPlanDto;
import com.campusbridge.backend.dto.LearningStepDto;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@DisplayName("PlanCache Unit Tests")
class PlanCacheTest {

    @Test
    @DisplayName("Stores and retrieves AI-generated plans until TTL expires")
    void shouldCacheAiGeneratedPlansOnly() {
        PlanCache cache = new PlanCache(10, 60_000L, Clock.fixed(Instant.parse("2026-12-21T00:00:00Z"), ZoneOffset.UTC));
        String key = PlanCache.computeKey("u1", "j1", "Cloud Engineer", List.of("Docker"), List.of("Java"), List.of("Docker"));

        LearningPlanDto aiPlan = new LearningPlanDto(
                true,
                "Disclaimer",
                "AI summary",
                List.of(new LearningStepDto("Docker", "Important", List.of("Build app"), 8))
        );

        cache.put(key, aiPlan);
        LearningPlanDto hit = cache.get(key);

        assertNotNull(hit);
        assertTrue(hit.isAiGenerated());
        assertEquals("AI summary", hit.getSummary());
    }

    @Test
    @DisplayName("Refuses to store fallback/template plans (aiGenerated=false)")
    void shouldIgnoreFallbackPlansOnPut() {
        PlanCache cache = new PlanCache();
        String key = PlanCache.computeKey("u1", "j1", "Cloud Engineer", List.of("Docker"), List.of("Java"), List.of("Docker"));

        LearningPlanDto fallbackPlan = new LearningPlanDto(
                false,
                "Disclaimer",
                "Template summary",
                List.of(new LearningStepDto("Docker", "Required", List.of("Tutorial"), 10))
        );

        cache.put(key, fallbackPlan);

        assertNull(cache.get(key));
        assertEquals(0, cache.size());
    }

    @Test
    @DisplayName("Cache key distinguishes different job titles and required skills")
    void shouldIncludeJobAndSkillContextInKey() {
        String key1 = PlanCache.computeKey("u1", "j1", "Backend Engineer", List.of("Java", "Docker"), List.of("Java"), List.of("Docker"));
        String key2 = PlanCache.computeKey("u1", "j1", "Senior Cloud Engineer", List.of("Java", "Docker"), List.of("Java"), List.of("Docker"));
        String key3 = PlanCache.computeKey("u1", "j1", "Backend Engineer", List.of("Java", "Docker", "AWS"), List.of("Java"), List.of("Docker", "AWS"));

        assertNotEquals(key1, key2);
        assertNotEquals(key1, key3);
    }
}
