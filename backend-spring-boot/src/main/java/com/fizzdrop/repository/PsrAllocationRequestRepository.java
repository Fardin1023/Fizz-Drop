package com.fizzdrop.repository;

import com.fizzdrop.entity.PsrAllocationRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface PsrAllocationRequestRepository extends JpaRepository<PsrAllocationRequest, Long> {
    List<PsrAllocationRequest> findBySalesOfficerIdOrderByCreatedAtDesc(Long salesOfficerId);
    List<PsrAllocationRequest> findByAsmIdOrderByCreatedAtDesc(Long asmId);
    List<PsrAllocationRequest> findByDistrictIdOrderByCreatedAtDesc(Long districtId);
    List<PsrAllocationRequest> findByStatusOrderByCreatedAtDesc(String status);
    Optional<PsrAllocationRequest> findByRequestCode(String requestCode);
}
