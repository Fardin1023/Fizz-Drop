package com.fizzdrop.repository;

import com.fizzdrop.entity.CentralStockRestockLog;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

/**
 * Repository for Superadmin central inventory restock audit records.
 */
public interface CentralStockRestockLogRepository extends JpaRepository<CentralStockRestockLog, Long> {
    List<CentralStockRestockLog> findAllByOrderByCreatedAtDesc();

    List<CentralStockRestockLog> findByProductIdOrderByCreatedAtDesc(Long productId);
}
