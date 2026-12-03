package com.smarttoll.repository;

import com.smarttoll.model.TollPass;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
public class PassRepository {
    private final JdbcTemplate jdbc;
    private final RowMapper<TollPass> mapper = (rs, row) -> {
        LocalDate start = rs.getDate("start_date").toLocalDate();
        LocalDate end = rs.getDate("end_date").toLocalDate();
        LocalDate today = LocalDate.now();
        String status = today.isBefore(start) ? "NOT YET ACTIVE" :
                today.isAfter(end) ? "EXPIRED" :
                        !end.isAfter(today.plusDays(7)) ? "EXPIRING SOON" : "ACTIVE";
        return new TollPass(rs.getString("pass_id"), rs.getString("vehicle_no"),
                rs.getString("owner_name"), start, end, rs.getBigDecimal("amount"),
                status, java.time.temporal.ChronoUnit.DAYS.between(today, end));
    };
    private static final String SELECT = "SELECT p.pass_id, p.vehicle_no, v.owner_name, p.start_date, p.end_date, p.amount " +
            "FROM passes p JOIN vehicles v ON v.vehicle_no = p.vehicle_no ";

    public PassRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<TollPass> findAll(String query) {
        String term = "%" + query.trim() + "%";
        return jdbc.query(SELECT + "WHERE p.pass_id LIKE ? OR p.vehicle_no LIKE ? ORDER BY p.start_date DESC",
                mapper, term, term);
    }

    public Optional<TollPass> findById(String passId) {
        return jdbc.query(SELECT + "WHERE p.pass_id = ?", mapper, passId).stream().findFirst();
    }

    public Optional<TollPass> findLatestForVehicle(String vehicleNo) {
        return jdbc.query(SELECT + "WHERE p.vehicle_no = ? ORDER BY p.end_date DESC, p.start_date DESC LIMIT 1",
                mapper, vehicleNo).stream().findFirst();
    }

    public List<TollPass> findExpiring(LocalDate today, LocalDate through) {
        return jdbc.query(SELECT + "WHERE p.start_date <= ? AND p.end_date BETWEEN ? AND ? ORDER BY p.end_date",
                mapper, java.sql.Date.valueOf(today), java.sql.Date.valueOf(today), java.sql.Date.valueOf(through));
    }

    public List<TollPass> findRecent(int limit) {
        return jdbc.query(SELECT + "ORDER BY p.start_date DESC LIMIT ?", mapper, limit);
    }

    public void insert(String passId, String vehicleNo, LocalDate start, LocalDate end, java.math.BigDecimal amount) {
        jdbc.update("INSERT INTO passes (pass_id, vehicle_no, start_date, end_date, amount) VALUES (?, ?, ?, ?, ?)",
                passId, vehicleNo, java.sql.Date.valueOf(start), java.sql.Date.valueOf(end), amount);
    }

    public long count() {
        Long count = jdbc.queryForObject("SELECT COUNT(*) FROM passes", Long.class);
        return count == null ? 0 : count;
    }

    public long countByStatus(String status) {
        LocalDate today = LocalDate.now();
        String sql = switch (status) {
            case "ACTIVE" -> "SELECT COUNT(*) FROM passes WHERE start_date <= ? AND end_date > ?";
            case "EXPIRED" -> "SELECT COUNT(*) FROM passes WHERE end_date < ?";
            case "EXPIRING SOON" -> "SELECT COUNT(*) FROM passes WHERE start_date <= ? AND end_date BETWEEN ? AND ?";
            default -> throw new IllegalArgumentException("Unknown pass status");
        };
        Object[] args = switch (status) {
            case "ACTIVE" -> new Object[]{java.sql.Date.valueOf(today), java.sql.Date.valueOf(today.plusDays(7))};
            case "EXPIRED" -> new Object[]{java.sql.Date.valueOf(today)};
            default -> new Object[]{java.sql.Date.valueOf(today), java.sql.Date.valueOf(today), java.sql.Date.valueOf(today.plusDays(7))};
        };
        Long count = jdbc.queryForObject(sql, Long.class, args);
        return count == null ? 0 : count;
    }

    public long countCreatedSince(LocalDate date) {
        Long count = jdbc.queryForObject("SELECT COUNT(*) FROM passes WHERE start_date >= ?",
                Long.class, java.sql.Date.valueOf(date));
        return count == null ? 0 : count;
    }
}
