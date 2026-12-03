package com.smarttoll.repository;

import com.smarttoll.model.Vehicle;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.time.LocalDate;

@Repository
public class VehicleRepository {
    private final JdbcTemplate jdbc;
    private final RowMapper<Vehicle> mapper = (rs, row) ->
            new Vehicle(rs.getString("vehicle_no"), rs.getString("owner_name"),
                    rs.getString("phone"), rs.getString("created_at"));

    public VehicleRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<Vehicle> findAll(String query) {
        String term = "%" + query.trim() + "%";
        return jdbc.query("SELECT vehicle_no, owner_name, phone, created_at FROM vehicles " +
                "WHERE vehicle_no LIKE ? OR owner_name LIKE ? ORDER BY created_at DESC",
                mapper, term, term);
    }

    public Optional<Vehicle> findByNumber(String vehicleNo) {
        return jdbc.query("SELECT vehicle_no, owner_name, phone, created_at FROM vehicles WHERE vehicle_no = ?",
                mapper, vehicleNo).stream().findFirst();
    }

    public boolean exists(String vehicleNo) {
        Integer count = jdbc.queryForObject("SELECT COUNT(*) FROM vehicles WHERE vehicle_no = ?", Integer.class, vehicleNo);
        return count != null && count > 0;
    }

    public void insert(String vehicleNo, String ownerName, String phone) {
        jdbc.update("INSERT INTO vehicles (vehicle_no, owner_name, phone) VALUES (?, ?, ?)",
                vehicleNo, ownerName, phone);
    }

    public void update(String vehicleNo, String ownerName, String phone) {
        jdbc.update("UPDATE vehicles SET owner_name = ?, phone = ? WHERE vehicle_no = ?",
                ownerName, phone, vehicleNo);
    }

    public int delete(String vehicleNo) {
        return jdbc.update("DELETE FROM vehicles WHERE vehicle_no = ?", vehicleNo);
    }

    public long count() {
        Long count = jdbc.queryForObject("SELECT COUNT(*) FROM vehicles", Long.class);
        return count == null ? 0 : count;
    }

    public long countCreatedSince(LocalDate date) {
        Long count = jdbc.queryForObject("SELECT COUNT(*) FROM vehicles WHERE created_at >= ?",
                Long.class, java.sql.Date.valueOf(date));
        return count == null ? 0 : count;
    }

    public List<java.util.Map<String, Object>> monthlyRegistrations() {
        return jdbc.queryForList("SELECT DATE_FORMAT(created_at, '%Y-%m') AS month, COUNT(*) AS total " +
                        "FROM vehicles WHERE created_at >= ? GROUP BY DATE_FORMAT(created_at, '%Y-%m') ORDER BY month",
                java.sql.Timestamp.valueOf(LocalDate.now().minusMonths(5).withDayOfMonth(1).atStartOfDay()));
    }
}
