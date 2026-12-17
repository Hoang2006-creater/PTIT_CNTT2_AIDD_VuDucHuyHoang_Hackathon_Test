package com.pawcare.dto;

import java.time.LocalDate;

public class DailyReportResponse {
  private LocalDate date;
  private KennelCapacity small;
  private KennelCapacity large;
  private int completedCount;
  private int totalBaseRevenue;
  private int totalRescheduleFee;
  private int totalDiscount;
  private int totalRevenue;

  public DailyReportResponse(
      LocalDate date,
      KennelCapacity small,
      KennelCapacity large,
      int completedCount,
      int totalBaseRevenue,
      int totalRescheduleFee,
      int totalDiscount,
      int totalRevenue) {
    this.date = date;
    this.small = small;
    this.large = large;
    this.completedCount = completedCount;
    this.totalBaseRevenue = totalBaseRevenue;
    this.totalRescheduleFee = totalRescheduleFee;
    this.totalDiscount = totalDiscount;
    this.totalRevenue = totalRevenue;
  }

  public LocalDate getDate() {
    return date;
  }

  public KennelCapacity getSmall() {
    return small;
  }

  public KennelCapacity getLarge() {
    return large;
  }

  public int getCompletedCount() {
    return completedCount;
  }

  public int getTotalBaseRevenue() {
    return totalBaseRevenue;
  }

  public int getTotalRescheduleFee() {
    return totalRescheduleFee;
  }

  public int getTotalDiscount() {
    return totalDiscount;
  }

  public int getTotalRevenue() {
    return totalRevenue;
  }

  public static class KennelCapacity {
    private int capacity;
    private int used;
    private int available;

    public KennelCapacity(int capacity, int used) {
      this.capacity = capacity;
      this.used = used;
      this.available = capacity - used;
    }

    public int getCapacity() {
      return capacity;
    }

    public int getUsed() {
      return used;
    }

    public int getAvailable() {
      return available;
    }
  }
}
