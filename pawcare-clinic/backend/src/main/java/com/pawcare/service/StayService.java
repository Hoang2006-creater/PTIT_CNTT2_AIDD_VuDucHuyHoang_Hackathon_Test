package com.pawcare.service;

import com.pawcare.dto.CompleteStayRequest;
import com.pawcare.dto.CreateStayRequest;
import com.pawcare.dto.DailyReportResponse;
import com.pawcare.dto.RescheduleRequest;
import com.pawcare.dto.RescheduleResponse;
import com.pawcare.exception.ApiException;
import com.pawcare.model.KennelType;
import com.pawcare.model.RescheduleHistory;
import com.pawcare.model.Stay;
import com.pawcare.model.StayStatus;
import com.pawcare.repository.RescheduleHistoryRepository;
import com.pawcare.repository.StayRepository;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.time.format.ResolverStyle;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Locale;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class StayService {
  public static final int MAX_CAPACITY_PER_TYPE = 4;
  public static final int MAX_RESCHEDULES = 2;
  public static final String LOYALTY_CODE_PAW10 = "PAW10";
  public static final int MIN_NIGHTS_FOR_PAW10 = 2;
  public static final int MAX_PAW10_DISCOUNT = 100_000;
  private static final int MIN_NIGHTS = 1;
  private static final int MAX_NIGHTS = 30;
  private static final DateTimeFormatter STRICT_DATE_FORMATTER =
      DateTimeFormatter.ofPattern("uuuu-MM-dd").withResolverStyle(ResolverStyle.STRICT);

  private final StayRepository stayRepository;
  private final RescheduleHistoryRepository rescheduleHistoryRepository;
  private final String configuredToday;

  public StayService(
      StayRepository stayRepository,
      RescheduleHistoryRepository rescheduleHistoryRepository,
      @Value("${pawcare.today:2026-12-20}") String configuredToday) {
    this.stayRepository = stayRepository;
    this.rescheduleHistoryRepository = rescheduleHistoryRepository;
    this.configuredToday = configuredToday;
  }

  public LocalDate getToday() {
    return parseStrictDate(configuredToday, "today");
  }

  public List<Stay> listStays(String rawStatus, String rawPetName) {
    String trimmedStatus = rawStatus == null ? "" : rawStatus.trim();
    String trimmedPetName = rawPetName == null ? "" : rawPetName.trim();

    StayStatus status = null;
    if (!trimmedStatus.isEmpty()) {
      status = parseStatus(trimmedStatus);
    }

    boolean hasPetName = !trimmedPetName.isEmpty();
    if (status != null && hasPetName) {
      return stayRepository.findByStatusAndPetNameContainingIgnoreCaseOrderByIdAsc(
          status, trimmedPetName);
    }
    if (status != null) {
      return stayRepository.findByStatusOrderByIdAsc(status);
    }
    if (hasPetName) {
      return stayRepository.findByPetNameContainingIgnoreCaseOrderByIdAsc(trimmedPetName);
    }
    return stayRepository.findAllByOrderByIdAsc();
  }

  @Transactional
  public Stay createStay(CreateStayRequest request) {
    if (request == null) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Request body is required");
    }

    String petName = validateRequiredText(request.getPetName(), "petName", 100);
    String ownerName = validateRequiredText(request.getOwnerName(), "ownerName", 100);
    KennelType kennelType = parseKennelType(request.getKennelType());
    LocalDate checkInDate = parseStrictDate(request.getCheckInDate(), "checkInDate");
    LocalDate today = getToday();
    if (checkInDate.isBefore(today)) {
      throw new ApiException(
          HttpStatus.BAD_REQUEST, "checkInDate cannot be before TODAY (" + today + ")");
    }

    Integer nights = request.getNights();
    if (nights == null || nights < MIN_NIGHTS || nights > MAX_NIGHTS) {
      throw new ApiException(
          HttpStatus.BAD_REQUEST, "nights must be an integer between 1 and 30");
    }

    long bookedCount =
        stayRepository.countByCheckInDateAndKennelTypeAndStatus(
            checkInDate, kennelType, StayStatus.BOOKED);
    if (bookedCount >= MAX_CAPACITY_PER_TYPE) {
      throw new ApiException(
          HttpStatus.CONFLICT,
          "Kennel capacity is full for " + kennelType + " on " + checkInDate);
    }

    Stay stay = new Stay();
    stay.setPetName(petName);
    stay.setOwnerName(ownerName);
    stay.setKennelType(kennelType);
    stay.setCheckInDate(checkInDate);
    stay.setNights(nights);
    stay.setTotalPrice(kennelType.getPricePerNight() * nights);
    stay.setStatus(StayStatus.BOOKED);
    stay.setRescheduleCount(0);
    stay.setTotalFee(0);
    stay.setDiscount(0);

    return stayRepository.save(stay);
  }

  @Transactional
  public Stay cancelStay(Long stayId) {
    Stay stay =
        stayRepository
            .findById(stayId)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Stay not found"));
    if (stay.getStatus() != StayStatus.BOOKED) {
      throw new ApiException(HttpStatus.CONFLICT, "Only BOOKED stays can be cancelled");
    }
    stay.setStatus(StayStatus.CANCELLED);
    return stayRepository.save(stay);
  }

  @Transactional
  public RescheduleResponse rescheduleStay(Long stayId, RescheduleRequest request) {
    if (request == null) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Request body is required");
    }

    LocalDate newDate = parseStrictDate(request.getNewDate(), "newDate");
    Stay stay =
        stayRepository
            .findById(stayId)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Stay not found"));

    if (stay.getStatus() != StayStatus.BOOKED) {
      throw new ApiException(HttpStatus.CONFLICT, "Only BOOKED stays can be rescheduled");
    }
    if (stay.getRescheduleCount() >= MAX_RESCHEDULES) {
      throw new ApiException(HttpStatus.CONFLICT, "Maximum reschedule limit (2) reached");
    }

    LocalDate today = getToday();
    if (newDate.isBefore(today)) {
      throw new ApiException(
          HttpStatus.BAD_REQUEST, "newDate cannot be before TODAY (" + today + ")");
    }

    LocalDate oldCheckInDate = stay.getCheckInDate();
    if (newDate.equals(oldCheckInDate)) {
      throw new ApiException(
          HttpStatus.BAD_REQUEST, "newDate must be different from current checkInDate");
    }

    long daysNotice = ChronoUnit.DAYS.between(today, oldCheckInDate);
    if (daysNotice < 0) {
      throw new ApiException(
          HttpStatus.CONFLICT, "Cannot reschedule a stay whose check-in date has already passed");
    }

    long bookedCount =
        stayRepository.countByCheckInDateAndKennelTypeAndStatus(
            newDate, stay.getKennelType(), StayStatus.BOOKED);
    if (bookedCount >= MAX_CAPACITY_PER_TYPE) {
      throw new ApiException(
          HttpStatus.CONFLICT,
          "Kennel capacity is full for " + stay.getKennelType() + " on " + newDate);
    }

    int fee = calculateRescheduleFee(stay.getTotalPrice(), daysNotice);

    stay.setCheckInDate(newDate);
    stay.setRescheduleCount(stay.getRescheduleCount() + 1);
    stay.setTotalFee(stay.getTotalFee() + fee);
    Stay savedStay = stayRepository.save(stay);

    RescheduleHistory entry =
        new RescheduleHistory(savedStay, oldCheckInDate, newDate, (int) daysNotice, fee, today);
    rescheduleHistoryRepository.save(entry);

    List<RescheduleHistory> history =
        rescheduleHistoryRepository.findByStay_IdOrderByIdAsc(stayId);
    return new RescheduleResponse(savedStay, fee, history);
  }

  public List<RescheduleHistory> getRescheduleHistory(Long stayId) {
    if (!stayRepository.existsById(stayId)) {
      throw new ApiException(HttpStatus.NOT_FOUND, "Stay not found");
    }
    return rescheduleHistoryRepository.findByStay_IdOrderByIdAsc(stayId);
  }

  @Transactional
  public Stay completeStay(Long stayId, CompleteStayRequest request) {
    Stay stay =
        stayRepository
            .findById(stayId)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Stay not found"));

    if (stay.getStatus() != StayStatus.BOOKED) {
      throw new ApiException(HttpStatus.CONFLICT, "Only BOOKED stays can be completed");
    }

    String rawCode = request == null ? null : request.getLoyaltyCode();
    String trimmedCode = rawCode == null ? "" : rawCode.trim();

    int discount = 0;
    if (!trimmedCode.isEmpty()) {
      if (!LOYALTY_CODE_PAW10.equalsIgnoreCase(trimmedCode)) {
        throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid loyalty code: " + trimmedCode);
      }
      if (stay.getNights() < MIN_NIGHTS_FOR_PAW10) {
        throw new ApiException(
            HttpStatus.BAD_REQUEST, "Loyalty code PAW10 requires at least 2 nights");
      }
      int rawDiscount = (stay.getTotalPrice() * 10 + 50) / 100;
      discount = Math.min(rawDiscount, MAX_PAW10_DISCOUNT);
    }

    int finalAmount = stay.getTotalPrice() + stay.getTotalFee() - discount;

    stay.setDiscount(discount);
    stay.setFinalAmount(finalAmount);
    stay.setStatus(StayStatus.COMPLETED);
    return stayRepository.save(stay);
  }

  public DailyReportResponse getDailyReport(String rawDate) {
    LocalDate reportDate = parseStrictDate(rawDate, "date");

    int smallUsed =
        (int)
            stayRepository.countByCheckInDateAndKennelTypeAndStatus(
                reportDate, KennelType.SMALL, StayStatus.BOOKED);
    int largeUsed =
        (int)
            stayRepository.countByCheckInDateAndKennelTypeAndStatus(
                reportDate, KennelType.LARGE, StayStatus.BOOKED);

    List<Stay> completedStays =
        stayRepository.findByCheckInDateAndStatus(reportDate, StayStatus.COMPLETED);

    int totalBaseRevenue = 0;
    int totalRescheduleFee = 0;
    int totalDiscount = 0;
    int totalRevenue = 0;

    for (Stay stay : completedStays) {
      int base = stay.getTotalPrice();
      int fee = stay.getTotalFee();
      int discount = stay.getDiscount();
      int finalAmt =
          stay.getFinalAmount() != null ? stay.getFinalAmount() : (base + fee - discount);
      totalBaseRevenue += base;
      totalRescheduleFee += fee;
      totalDiscount += discount;
      totalRevenue += finalAmt;
    }

    return new DailyReportResponse(
        reportDate,
        new DailyReportResponse.KennelCapacity(MAX_CAPACITY_PER_TYPE, smallUsed),
        new DailyReportResponse.KennelCapacity(MAX_CAPACITY_PER_TYPE, largeUsed),
        completedStays.size(),
        totalBaseRevenue,
        totalRescheduleFee,
        totalDiscount,
        totalRevenue);
  }

  private int calculateRescheduleFee(int totalPrice, long daysNotice) {
    if (daysNotice >= 3) {
      return 0;
    }
    if (daysNotice >= 1) {
      return (int) Math.round(totalPrice * 0.15);
    }
    return (int) Math.round(totalPrice * 0.30);
  }

  private String validateRequiredText(String rawValue, String fieldName, int maxLength) {
    if (rawValue == null || rawValue.trim().isEmpty()) {
      throw new ApiException(HttpStatus.BAD_REQUEST, fieldName + " is required");
    }
    String trimmed = rawValue.trim();
    if (trimmed.length() > maxLength) {
      throw new ApiException(
          HttpStatus.BAD_REQUEST, fieldName + " must be at most " + maxLength + " characters");
    }
    return trimmed;
  }

  private StayStatus parseStatus(String value) {
    try {
      return StayStatus.valueOf(value.toUpperCase(Locale.ROOT));
    } catch (IllegalArgumentException ex) {
      throw new ApiException(
          HttpStatus.BAD_REQUEST,
          "Invalid status filter. Allowed values: BOOKED, CANCELLED, COMPLETED");
    }
  }

  private KennelType parseKennelType(String rawValue) {
    if (rawValue == null || rawValue.trim().isEmpty()) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "kennelType (or cageType) is required");
    }
    try {
      return KennelType.valueOf(rawValue.trim().toUpperCase(Locale.ROOT));
    } catch (IllegalArgumentException ex) {
      throw new ApiException(
          HttpStatus.BAD_REQUEST, "Invalid kennelType. Allowed values: SMALL, LARGE");
    }
  }

  public LocalDate parseStrictDate(String rawDate, String fieldName) {
    if (rawDate == null || rawDate.trim().isEmpty()) {
      throw new ApiException(HttpStatus.BAD_REQUEST, fieldName + " is required");
    }
    try {
      return LocalDate.parse(rawDate.trim(), STRICT_DATE_FORMATTER);
    } catch (DateTimeParseException ex) {
      throw new ApiException(
          HttpStatus.BAD_REQUEST, fieldName + " must be a valid calendar date in YYYY-MM-DD format");
    }
  }
}
