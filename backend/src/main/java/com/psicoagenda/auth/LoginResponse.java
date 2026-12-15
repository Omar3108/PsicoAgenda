package com.psicoagenda.auth;

public record LoginResponse(
        String token,
        long expiresInSeconds,
        UserInfo user
) {
}
