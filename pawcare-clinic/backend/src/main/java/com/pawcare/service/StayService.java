package com.pawcare.service;

import com.pawcare.dto.CreateStayRequest;
import com.pawcare.exception.ApiException;
import com.pawcare.model.KennelType;
import com.pawcare.model.Stay;
import com.pawcare.model.StayStatus;
import com.pawcare.repository.StayRepository;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.time.format.ResolverStyle;
import java.util.List;
import java.util.Locale;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class StayService {
  public static final int MAX_CAPACITY_PER_TYPE = 4;
  private static final int MIN_NIGHTS = 1;
  private static final int MAX_NIGHTS = 30;
  private static final DateTimeFormatter STRICT_DATE_FORMATTER =
      DateTimeFormatter.ofPattern("uuuu-MM-dd").withResolverStyle(ResolverStyle.STRICT);

  private final StayRepository stayRepository;
  private final String configuredToday;

  public StayService(
      StayRepository stayRepository,
      @Value("${pawcare.today:2026-12-20}") String configuredToday) {
    this.stayRepository = stayRepository;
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
