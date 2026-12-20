package com.foodrescue;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;
import org.springframework.scheduling.annotation.EnableScheduling;

/** UserDetailsServiceAutoConfiguration is excluded: authentication is JwtAuthFilter only, so Spring's
 *  generated in-memory user (and the password it logs at startup) would be an unused second login. */
@SpringBootApplication(exclude = UserDetailsServiceAutoConfiguration.class)
@ConfigurationPropertiesScan
@EnableScheduling
public class FoodRescueApplication {
    public static void main(String[] args) {
        SpringApplication.run(FoodRescueApplication.class, args);
    }
}
