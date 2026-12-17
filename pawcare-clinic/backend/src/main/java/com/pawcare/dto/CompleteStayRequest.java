package com.pawcare.dto;

import com.fasterxml.jackson.annotation.JsonAlias;

public class CompleteStayRequest {
  @JsonAlias("voucherCode")
  private String loyaltyCode;

  public String getLoyaltyCode() {
    return loyaltyCode;
  }

  public void setLoyaltyCode(String loyaltyCode) {
    this.loyaltyCode = loyaltyCode;
  }
}
