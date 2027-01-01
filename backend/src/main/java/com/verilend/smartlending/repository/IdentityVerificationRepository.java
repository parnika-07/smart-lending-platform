package com.verilend.smartlending.repository;

import com.verilend.smartlending.entity.IdentityVerification;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface IdentityVerificationRepository extends JpaRepository<IdentityVerification, Long> {
    List<IdentityVerification> findAllByUserIdOrderByVerifiedAtDesc(Long userId);
    Optional<IdentityVerification> findTopByUserIdOrderByIdDesc(Long userId);
}
