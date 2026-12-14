import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;

/**
 * Black-box HTTP tests for the Relay API.
 *
 * These tests do not import any Java implementation of Relay: they exercise
 * the running Express service exactly as a client would, using the JDK's
 * java.net.http.HttpClient. A local PostgreSQL and Mailpit instance must be
 * available (see run.sh).
 */
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class ApiBlackBoxTest {

    private static final String BASE = System.getenv().getOrDefault("API_BASE_URL", "http://localhost:4000");
    private static final String EMAIL = "junit-" + System.currentTimeMillis() + "@gmail.com";
    private static final String PASSWORD = "Testpass1!";

    private final HttpClient client = HttpClient.newBuilder()
            .version(HttpClient.Version.HTTP_1_1)
            .connectTimeout(Duration.ofSeconds(5))
            .build();

    private HttpResponse<String> get(String path) throws Exception {
        HttpRequest request = HttpRequest.newBuilder(URI.create(BASE + path))
                .timeout(Duration.ofSeconds(10))
                .GET()
                .build();
        return client.send(request, HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> post(String path, String json) throws Exception {
        HttpRequest request = HttpRequest.newBuilder(URI.create(BASE + path))
                .timeout(Duration.ofSeconds(10))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json))
                .build();
        return client.send(request, HttpResponse.BodyHandlers.ofString());
    }

    @Test
    @Order(1)
    void healthEndpointReturnsOk() throws Exception {
        HttpResponse<String> response = get("/api/health");
        assertEquals(200, response.statusCode());
        assertTrue(response.body().contains("\"status\":\"ok\""));
        assertTrue(response.body().contains("timestamp"));
    }

    @Test
    @Order(2)
    void meRequiresSession() throws Exception {
        assertEquals(401, get("/api/auth/me").statusCode());
    }

    @Test
    @Order(3)
    void scheduleRequiresSession() throws Exception {
        // Regression: /api/meetings/schedule must not be shadowed by /:id.
        assertEquals(401, get("/api/meetings/schedule").statusCode());
    }

    @Test
    @Order(4)
    void externalMeetingsRequireSession() throws Exception {
        // Regression: the external router is mounted after /api/meetings.
        assertEquals(401, get("/api/meetings/external").statusCode());
    }

    @Test
    @Order(5)
    void weakPasswordIsRejected() throws Exception {
        String body = String.format("{\"email\":\"%s\",\"fullName\":\"JUnit User\",\"password\":\"weakpass\"}", EMAIL);
        assertEquals(400, post("/api/auth/signup", body).statusCode());
    }

    @Test
    @Order(6)
    void disposableEmailIsRejected() throws Exception {
        String body = String.format("{\"email\":\"junit@mailinator.com\",\"fullName\":\"JUnit User\",\"password\":\"%s\"}", PASSWORD);
        HttpResponse<String> response = post("/api/auth/signup", body);
        assertEquals(400, response.statusCode());
        assertTrue(response.body().toLowerCase().contains("disposable"));
    }

    @Test
    @Order(7)
    void validSignupCreatesAccount() throws Exception {
        String body = String.format("{\"email\":\"%s\",\"fullName\":\"JUnit User\",\"password\":\"%s\"}", EMAIL, PASSWORD);
        assertEquals(201, post("/api/auth/signup", body).statusCode());
    }

    @Test
    @Order(8)
    void duplicateSignupIsRejected() throws Exception {
        String body = String.format("{\"email\":\"%s\",\"fullName\":\"JUnit User\",\"password\":\"%s\"}", EMAIL, PASSWORD);
        HttpResponse<String> response = post("/api/auth/signup", body);
        assertEquals(409, response.statusCode());
        assertTrue(response.body().toLowerCase().contains("already exists"));
    }

    @Test
    @Order(9)
    void loginIsBlockedBeforeVerification() throws Exception {
        String body = String.format("{\"email\":\"%s\",\"password\":\"%s\"}", EMAIL, PASSWORD);
        HttpResponse<String> response = post("/api/auth/login", body);
        assertEquals(403, response.statusCode());
        assertTrue(response.body().contains("requiresVerification"));
    }

    @Test
    @Order(10)
    void wrongPasswordIsRejected() throws Exception {
        String body = String.format("{\"email\":\"%s\",\"password\":\"Wrongpass1!\"}", EMAIL);
        assertEquals(401, post("/api/auth/login", body).statusCode());
    }
}
