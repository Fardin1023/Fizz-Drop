package com.fizzdrop.repository;

import com.fizzdrop.entity.SupplierMerchandiseAllocation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface SupplierMerchandiseAllocationRepository extends JpaRepository<SupplierMerchandiseAllocation, Long> {
    List<SupplierMerchandiseAllocation> findBySupplierIdOrderByCreatedAtDesc(Long supplierId);
}
