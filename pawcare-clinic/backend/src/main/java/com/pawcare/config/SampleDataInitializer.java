package com.pawcare.config;

import com.pawcare.model.KennelType;
import com.pawcare.model.Stay;
import com.pawcare.model.StayStatus;
import com.pawcare.repository.StayRepository;
import java.time.LocalDate;
import java.util.List;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

@Component
public class SampleDataInitializer implements CommandLineRunner {
  private final StayRepository stayRepository;

  public SampleDataInitializer(StayRepository stayRepository) {
    this.stayRepository = stayRepository;
  }

  @Override
  public void run(String... args) {
    if (stayRepository.count() > 0) {
      return;
    }
    List<Stay> samples =
        List.of(
            build("Milo", "Nguyen Minh Anh", KennelType.SMALL, "2026-12-25", 2, 400000, StayStatus.BOOKED),
            build("Bong", "Tran Quoc Bao", KennelType.SMALL, "2026-12-22", 3, 600000, StayStatus.BOOKED),
            build("Lucky", "Le Thu Ha", KennelType.LARGE, "2026-12-20", 2, 500000, StayStatus.BOOKED),
            build("Kiki", "Pham Gia Huy", KennelType.SMALL, "2026-12-28", 1, 200000, StayStatus.CANCELLED),
            build("Max", "Do Hai Nam", KennelType.LARGE, "2026-12-15", 2, 500000, StayStatus.COMPLETED),
            build("Su", "Vo Lan Chi", KennelType.SMALL, "2026-12-26", 1, 200000, StayStatus.BOOKED),
            build("Bi", "Hoang Duc Anh", KennelType.SMALL, "2026-12-26", 1, 200000, StayStatus.BOOKED),
            build("Na", "Bui Thanh Mai", KennelType.SMALL, "2026-12-26", 1, 200000, StayStatus.BOOKED),
            build("Xoai", "Dang Quang Vinh", KennelType.SMALL, "2026-12-26", 1, 200000, StayStatus.BOOKED));
    stayRepository.saveAll(samples);
  }

  private Stay build(
      String petName,
      String ownerName,
      KennelType kennelType,
      String checkInDate,
      int nights,
      int totalPrice,
      StayStatus status) {
    Stay stay = new Stay();
    stay.setPetName(petName);
    stay.setOwnerName(ownerName);
    stay.setKennelType(kennelType);
    stay.setCheckInDate(LocalDate.parse(checkInDate));
    stay.setNights(nights);
    stay.setTotalPrice(totalPrice);
    stay.setStatus(status);
    stay.setRescheduleCount(0);
    stay.setTotalFee(0);
    return stay;
  }
}
