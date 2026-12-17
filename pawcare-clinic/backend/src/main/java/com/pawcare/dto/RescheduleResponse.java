package com.pawcare.dto;

import com.pawcare.model.RescheduleHistory;
import com.pawcare.model.Stay;
import java.util.List;

public class RescheduleResponse {
  private Stay stay;
  private int fee;
  private List<RescheduleHistory> history;

  public RescheduleResponse(Stay stay, int fee, List<RescheduleHistory> history) {
    this.stay = stay;
    this.fee = fee;
    this.history = history;
  }

  public Stay getStay() {
    return stay;
  }

  public int getFee() {
    return fee;
  }

  public List<RescheduleHistory> getHistory() {
    return history;
  }
}
