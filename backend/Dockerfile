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
 && cp target/foodrescue-backend-*.jar /app.jar \
 && java -Djarmode=tools -jar /app.jar extract --destination /extracted

# ---- run
FROM eclipse-temurin:21-jre-alpine
RUN addgroup -S app && adduser -S -G app app \
 && mkdir -p /data/uploads && chown app:app /data/uploads
WORKDIR /app
COPY --from=build --chown=app:app /extracted/ ./
USER app

ENV PORT=8080 \
    UPLOAD_DIR=/data/uploads \
    JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75 -XX:+UseSerialGC -XX:TieredStopAtLevel=1 -Xss512k"
VOLUME /data/uploads
EXPOSE 8080

# Faster start: start the app once without a database, and save the loaded classes in a CDS archive.
# If this step or the archive fails, the app still starts normally, only slower.
RUN DB_URL=jdbc:postgresql://127.0.0.1:1/none DB_USERNAME=none DB_PASSWORD=none \
    JWT_SECRET=build-only-placeholder-0123456789abcdefghijklmnop \
    java -XX:ArchiveClassesAtExit=app.jsa -Dspring.context.exit=onRefresh \
      -Dspring.flyway.enabled=false -Dspring.jpa.hibernate.ddl-auto=none \
      -Dspring.jpa.properties.hibernate.boot.allow_jdbc_metadata_access=false \
      -Dspring.jpa.database-platform=org.hibernate.dialect.PostgreSQLDialect \
      -jar app.jar > /tmp/cds.log 2>&1 || tail -n 20 /tmp/cds.log

HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/actuator/health || exit 1

ENTRYPOINT ["java", "-XX:SharedArchiveFile=/app/app.jsa", "-jar", "app.jar"]
