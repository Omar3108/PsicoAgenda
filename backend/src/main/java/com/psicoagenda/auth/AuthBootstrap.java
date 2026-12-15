package com.psicoagenda.auth;

import io.quarkus.elytron.security.common.BcryptUtil;
import io.quarkus.runtime.StartupEvent;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;
import jakarta.transaction.Transactional;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;

@ApplicationScoped
public class AuthBootstrap {

    private static final Logger LOG = Logger.getLogger(AuthBootstrap.class);

    @ConfigProperty(name = "app.auth.admin-email")
    String adminEmail;

    @ConfigProperty(name = "app.auth.admin-name")
    String adminName;

    @ConfigProperty(name = "app.auth.admin-password")
    String adminPassword;

    @Transactional
    void onStart(@Observes StartupEvent event) {
        if (Usuario.count() == 0) {
            Usuario admin = new Usuario();
            admin.email = adminEmail.trim().toLowerCase();
            admin.nombre = adminName.trim();
            admin.passwordHash = BcryptUtil.bcryptHash(adminPassword);
            admin.rol = "PSICOLOGA";
            admin.persist();
            LOG.infof("Cuenta privada inicial creada para %s", admin.email);
        }
    }
}
