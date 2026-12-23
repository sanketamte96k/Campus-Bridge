package com.campusbridge.backend.client;

public class LlmClientException extends RuntimeException {

    private final LlmErrorCategory category;
    private final Integer httpStatus;

    public LlmClientException(LlmErrorCategory category, String message) {
        this(category, null, message, null);
    }

    public LlmClientException(LlmErrorCategory category, Integer httpStatus, String message) {
        this(category, httpStatus, message, null);
    }

    public LlmClientException(LlmErrorCategory category, Integer httpStatus, String message, Throwable cause) {
        super(message, cause);
        this.category = category;
        this.httpStatus = httpStatus;
    }

    public LlmErrorCategory getCategory() {
        return category;
    }

    public Integer getHttpStatus() {
        return httpStatus;
    }
}
