package com.pawcare.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.LocalDate;

@Entity
@Table(name = "reschedule_history")
public class RescheduleHistory {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "stay_id", nullable = false)
  @JsonIgnore
  private Stay stay;

  @Column(name = "stay_id", insertable = false, updatable = false)
  private Long stayId;

  @Column(name = "old_check_in_date", nullable = false)
  private LocalDate oldCheckInDate;

  @Column(name = "new_check_in_date", nullable = false)
  private LocalDate newCheckInDate;

  @Column(name = "days_notice", nullable = false)
  private Integer daysNotice;

  @Column(name = "fee", nullable = false)
  private Integer fee;

  @Column(name = "rescheduled_date", nullable = false)
  private LocalDate rescheduledDate;

  public RescheduleHistory() {}

  public RescheduleHistory(
      Stay stay,
      LocalDate oldCheckInDate,
      LocalDate newCheckInDate,
      int daysNotice,
      int fee,
      LocalDate rescheduledDate) {
    this.stay = stay;
    this.stayId = stay.getId();
    this.oldCheckInDate = oldCheckInDate;
    this.newCheckInDate = newCheckInDate;
    this.daysNotice = daysNotice;
    this.fee = fee;
    this.rescheduledDate = rescheduledDate;
  }

  public Long getId() {
    return id;
  }

  public Stay getStay() {
    return stay;
  }

  public void setStay(Stay stay) {
    this.stay = stay;
    this.stayId = stay != null ? stay.getId() : null;
  }

  public Long getStayId() {
    return stayId != null ? stayId : (stay != null ? stay.getId() : null);
  }

  public LocalDate getOldCheckInDate() {
    return oldCheckInDate;
  }

  public void setOldCheckInDate(LocalDate oldCheckInDate) {
    this.oldCheckInDate = oldCheckInDate;
  }

  public LocalDate getNewCheckInDate() {
    return newCheckInDate;
  }

  public void setNewCheckInDate(LocalDate newCheckInDate) {
    this.newCheckInDate = newCheckInDate;
  }

  public Integer getDaysNotice() {
    return daysNotice;
  }

  public void setDaysNotice(Integer daysNotice) {
    this.daysNotice = daysNotice;
  }

  public Integer getFee() {
    return fee;
  }

  public void setFee(Integer fee) {
    this.fee = fee;
  }

  public LocalDate getRescheduledDate() {
    return rescheduledDate;
  }

  public void setRescheduledDate(LocalDate rescheduledDate) {
    this.rescheduledDate = rescheduledDate;
  }
}
