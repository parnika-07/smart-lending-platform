-- Store monotonic UTC epoch milliseconds for OTP expiry to prevent H2/JDBC timezone offset skew

ALTER TABLE email_otp_verifications ADD COLUMN expires_at_epoch_ms BIGINT NOT NULL DEFAULT 0;
