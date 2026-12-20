package com.foodrescue.mission;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MissionEventRepository extends JpaRepository<MissionEvent, Long> {
    List<MissionEvent> findByMissionIdOrderByIdAsc(UUID missionId);
}
