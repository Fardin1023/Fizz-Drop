package com.fizzdrop.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.List;

public class AdminReviewDTO {

    @JsonProperty("action")
    private String action; // "APPROVE_FULL", "APPROVE_PARTIAL", "REJECT"

    @JsonProperty("admin_remarks")
    @JsonAlias({"admin_remarks", "adminRemarks", "remarks"})
    private String adminRemarks;

    @JsonProperty("free_product_id")
    @JsonAlias({"free_product_id", "freeProductId"})
    private Long freeProductId;

    @JsonProperty("free_product_name")
    @JsonAlias({"free_product_name", "freeProductName"})
    private String freeProductName;

    @JsonProperty("free_cases")
    @JsonAlias({"free_cases", "freeCases", "free_quantity", "freeQuantity"})
    private Integer freeCases;

    @JsonProperty("items")
    private List<ItemApproval> items;

    @JsonProperty("compensate_claim_ids")
    @JsonAlias({"compensate_claim_ids", "compensateClaimIds"})
    private List<Long> compensateClaimIds;

    public static class ItemApproval {
        @JsonProperty("item_id")
        @JsonAlias({"item_id", "itemId", "id"})
        private Long itemId;

        @JsonProperty("approved_quantity")
        @JsonAlias({"approved_quantity", "approvedQuantity", "quantity"})
        private Integer approvedQuantity;

        public Long getItemId() { return itemId; }
        public void setItemId(Long itemId) { this.itemId = itemId; }

        public Integer getApprovedQuantity() { return approvedQuantity; }
        public void setApprovedQuantity(Integer approvedQuantity) { this.approvedQuantity = approvedQuantity; }
    }

    public String getAction() { return action; }
    public void setAction(String action) { this.action = action; }

    public String getAdminRemarks() { return adminRemarks; }
    public void setAdminRemarks(String adminRemarks) { this.adminRemarks = adminRemarks; }

    public Long getFreeProductId() { return freeProductId; }
    public void setFreeProductId(Long freeProductId) { this.freeProductId = freeProductId; }

    public String getFreeProductName() { return freeProductName; }
    public void setFreeProductName(String freeProductName) { this.freeProductName = freeProductName; }

    public Integer getFreeCases() { return freeCases; }
    public void setFreeCases(Integer freeCases) { this.freeCases = freeCases; }

    public List<ItemApproval> getItems() { return items; }
    public void setItems(List<ItemApproval> items) { this.items = items; }

    public List<Long> getCompensateClaimIds() { return compensateClaimIds; }
    public void setCompensateClaimIds(List<Long> compensateClaimIds) { this.compensateClaimIds = compensateClaimIds; }
}
