package com.fizzdrop.repository;

import com.fizzdrop.entity.SupplierMerchandiseInventory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface SupplierMerchandiseInventoryRepository extends JpaRepository<SupplierMerchandiseInventory, Long> {
    List<SupplierMerchandiseInventory> findBySupplierId(Long supplierId);
    Optional<SupplierMerchandiseInventory> findBySupplierIdAndMerchandiseId(Long supplierId, Long merchandiseId);
}
