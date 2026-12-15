package com.psicoagenda.auth;

public record UserInfo(
        Long id,
        String email,
        String nombre,
        String rol
) {
    public static UserInfo from(Usuario usuario) {
        return new UserInfo(usuario.id, usuario.email, usuario.nombre, usuario.rol);
    }
}
