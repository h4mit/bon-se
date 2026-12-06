FROM quay.io/keycloak/keycloak:26.8.2 AS keycloak
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /provider
COPY --from=keycloak /opt/keycloak/lib/lib /keycloak-libs
COPY src/main src/main
RUN mkdir classes && find src/main/java -name '*.java' > sources.txt && \
    javac --release 21 -proc:none -cp '/keycloak-libs/main/*:/keycloak-libs/boot/*' -d classes @sources.txt && \
    jar --create --file portal-provider.jar -C classes . -C src/main/resources .

FROM keycloak
COPY --from=build --chown=keycloak:keycloak /provider/portal-provider.jar /opt/keycloak/providers/portal-provider.jar
