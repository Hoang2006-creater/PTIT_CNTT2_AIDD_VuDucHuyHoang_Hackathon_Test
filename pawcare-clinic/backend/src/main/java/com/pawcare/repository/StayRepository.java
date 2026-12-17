package com.pawcare.repository;

import com.pawcare.model.KennelType;
import com.pawcare.model.Stay;
import com.pawcare.model.StayStatus;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StayRepository extends JpaRepository<Stay, Long> {
  List<Stay> findAllByOrderByIdAsc();

  List<Stay> findByStatusOrderByIdAsc(StayStatus status);

  List<Stay> findByPetNameContainingIgnoreCaseOrderByIdAsc(String petName);

  List<Stay> findByStatusAndPetNameContainingIgnoreCaseOrderByIdAsc(
      StayStatus status, String petName);

  long countByCheckInDateAndKennelTypeAndStatus(
      LocalDate checkInDate, KennelType kennelType, StayStatus status);

  List<Stay> findByCheckInDateAndStatus(LocalDate checkInDate, StayStatus status);
}
