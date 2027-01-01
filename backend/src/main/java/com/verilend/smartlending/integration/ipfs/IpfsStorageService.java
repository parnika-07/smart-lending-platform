 
package com.verilend.smartlending.integration.ipfs;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.verilend.smartlending.exception.ExternalServiceUnavailableException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.MediaType;
import org.springframework.http.client.MultipartBodyBuilder;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.BodyInserters;
import org.springframework.web.reactive.function.client.WebClient;

import java.time.Duration;

/**
 * IPFS Kubo HTTP API client (/api/v0/add and /api/v0/cat).
 * Does not invent fake CIDs when the IPFS node is unavailable.
 */
@Service
public class IpfsStorageService {

    private final WebClient webClient;
    private final String ipfsApiUrl;
    private final long timeoutMs;

    public IpfsStorageService(
            WebClient.Builder webClientBuilder,
            @Value("${app.ipfs.api-url:http://localhost:5001}") String ipfsApiUrl,
            @Value("${app.ipfs.timeout-ms:10000}") long timeoutMs) {
        this.ipfsApiUrl = ipfsApiUrl;
        this.timeoutMs = timeoutMs;
        this.webClient = webClientBuilder.baseUrl(ipfsApiUrl).build();
    }

    public record IpfsAddResponse(
            @JsonProperty("Name") String name,
            @JsonProperty("Hash") String hash,
            @JsonProperty("Size") String size
    ) {}

    public String uploadFile(String filename, byte[] bytes) {
        try {
            MultipartBodyBuilder builder = new MultipartBodyBuilder();
            builder.part("file", new ByteArrayResource(bytes) {
                @Override
                public String getFilename() {
                    return filename;
                }
            });

            IpfsAddResponse response = webClient.post()
                    .uri("/api/v0/add?pin=true")
                    .contentType(MediaType.MULTIPART_FORM_DATA)
                    .body(BodyInserters.fromMultipartData(builder.build()))
                    .retrieve()
                    .bodyToMono(IpfsAddResponse.class)
                    .block(Duration.ofMillis(timeoutMs));

            if (response == null || response.hash() == null || response.hash().isBlank()) {
                throw new ExternalServiceUnavailableException(
                        "IPFS node did not return a valid Content Identifier (CID).",
                        "IPFS_INVALID_RESPONSE"
                );
            }
            return response.hash();
        } catch (ExternalServiceUnavailableException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new ExternalServiceUnavailableException(
                    "IPFS storage service at " + ipfsApiUrl + " is unavailable: " + ex.getMessage(),
                    "IPFS_UNAVAILABLE",
                    ex
            );
        }
    }

    public byte[] retrieveFile(String cid) {
        try {
            byte[] content = webClient.post()
                    .uri(uriBuilder -> uriBuilder.path("/api/v0/cat").queryParam("arg", cid).build())
                    .retrieve()
                    .bodyToMono(byte[].class)
                    .block(Duration.ofMillis(timeoutMs));

            if (content == null) {
                throw new ExternalServiceUnavailableException(
                        "IPFS returned empty content for CID " + cid,
                        "IPFS_RETRIEVAL_FAILED"
                );
            }
            return content;
        } catch (ExternalServiceUnavailableException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new ExternalServiceUnavailableException(
                    "Failed to retrieve document from IPFS at " + ipfsApiUrl + ": " + ex.getMessage(),
                    "IPFS_UNAVAILABLE",
                    ex
            );
        }
    }

    public String getConfiguredUrl() {
        return ipfsApiUrl;
    }
}
