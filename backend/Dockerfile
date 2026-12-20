# FoodRescue backend: Spring Boot 3 on Java 21.
# Build:  docker build -t foodrescue-backend ./backend
# Needs at runtime: DB_URL, DB_USERNAME, DB_PASSWORD, JWT_SECRET (see ../.env.example).

# ---- build
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /src
# Download dependencies first so they are cached while the code changes.
COPY pom.xml .
RUN mvn -q -B dependency:go-offline
COPY src ./src
RUN mvn -q -B package -DskipTests \
 && cp target/foodrescue-backend-*.jar /app.jar

# ---- run
FROM eclipse-temurin:21-jre-alpine
RUN addgroup -S app && adduser -S -G app app \
 && mkdir -p /data/uploads && chown app:app /data/uploads
WORKDIR /app
COPY --from=build /app.jar app.jar
USER app

ENV PORT=8080 \
    UPLOAD_DIR=/data/uploads \
    JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75 -XX:+UseSerialGC -Xss512k"
VOLUME /data/uploads
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/actuator/health || exit 1

ENTRYPOINT ["java", "-jar", "/app/app.jar"]
