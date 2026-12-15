FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app

COPY pom.xml .
RUN mvn dependency:go-offline -B

COPY src src
RUN mvn package -DskipTests -B

FROM eclipse-temurin:21-jre-alpine
WORKDIR /deployments

RUN addgroup -S quarkus && adduser -S quarkus -G quarkus
COPY --from=build --chown=quarkus:quarkus /app/target/quarkus-app/lib/ /deployments/lib/
COPY --from=build --chown=quarkus:quarkus /app/target/quarkus-app/*.jar /deployments/
COPY --from=build --chown=quarkus:quarkus /app/target/quarkus-app/app/ /deployments/app/
COPY --from=build --chown=quarkus:quarkus /app/target/quarkus-app/quarkus/ /deployments/quarkus/

EXPOSE 8080
USER quarkus

ENV JAVA_OPTS="-XX:MaxRAMPercentage=75.0 -Dquarkus.http.host=0.0.0.0 -Djava.util.logging.manager=org.jboss.logmanager.LogManager"
ENTRYPOINT ["sh", "-c", "java $JAVA_OPTS -jar /deployments/quarkus-run.jar"]
