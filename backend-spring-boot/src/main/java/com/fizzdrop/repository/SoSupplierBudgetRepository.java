package com.fizzdrop.repository;

import com.fizzdrop.entity.SoSupplierBudget;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface SoSupplierBudgetRepository extends JpaRepository<SoSupplierBudget, Long> {
    List<SoSupplierBudget> findBySalesOfficerId(Long salesOfficerId);
    Optional<SoSupplierBudget> findBySalesOfficerIdAndSupplierId(Long salesOfficerId, Long supplierId);
}
