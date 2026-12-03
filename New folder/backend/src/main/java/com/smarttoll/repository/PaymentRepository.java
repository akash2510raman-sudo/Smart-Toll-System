package com.smarttoll.repository;

import com.smarttoll.model.Payment;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Repository
public class PaymentRepository {
    private final JdbcTemplate jdbc;
    private final RowMapper<Payment> mapper = (rs, row) ->
            new Payment(rs.getString("payment_id"), rs.getString("pass_id"), rs.getString("vehicle_no"),
                    rs.getString("owner_name"), rs.getBigDecimal("amount"),
                    rs.getDate("payment_date").toLocalDate(), rs.getString("status"));

    public PaymentRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    private static final String SELECT = "SELECT pay.payment_id, pay.pass_id, p.vehicle_no, v.owner_name, " +
            "pay.amount, pay.payment_date, pay.status FROM payments pay " +
            "JOIN passes p ON p.pass_id = pay.pass_id JOIN vehicles v ON v.vehicle_no = p.vehicle_no ";

    public List<Payment> findAll(String vehicleQuery, String status, LocalDate from, LocalDate to) {
        StringBuilder sql = new StringBuilder(SELECT + "WHERE p.vehicle_no LIKE ? ");
        java.util.List<Object> args = new java.util.ArrayList<>();
        args.add("%" + vehicleQuery.trim() + "%");
        if (status != null && !status.isBlank()) {
            sql.append("AND pay.status = ? ");
            args.add(status);
        }
        if (from != null) {
            sql.append("AND pay.payment_date >= ? ");
            args.add(java.sql.Date.valueOf(from));
        }
        if (to != null) {
            sql.append("AND pay.payment_date <= ? ");
            args.add(java.sql.Date.valueOf(to));
        }
        sql.append("ORDER BY pay.payment_date DESC, pay.created_at DESC");
        return jdbc.query(sql.toString(), mapper, args.toArray());
    }

    public List<Payment> findRecent(int limit) {
        return jdbc.query(SELECT + "ORDER BY pay.payment_date DESC, pay.created_at DESC LIMIT ?", mapper, limit);
    }

    public void insert(String paymentId, String passId, BigDecimal amount, LocalDate date, String status) {
        jdbc.update("INSERT INTO payments (payment_id, pass_id, amount, payment_date, status) VALUES (?, ?, ?, ?, ?)",
                paymentId, passId, amount, java.sql.Date.valueOf(date), status);
    }

    public BigDecimal totalCollected() {
        BigDecimal value = jdbc.queryForObject("SELECT COALESCE(SUM(amount), 0) FROM payments WHERE status = 'SUCCESS'",
                BigDecimal.class);
        return value == null ? BigDecimal.ZERO : value;
    }

    public List<java.util.Map<String, Object>> monthlyTotals() {
        return jdbc.queryForList("SELECT DATE_FORMAT(payment_date, '%Y-%m') AS month, " +
                "COALESCE(SUM(CASE WHEN status = 'SUCCESS' THEN amount ELSE 0 END), 0) AS total " +
                "FROM payments WHERE payment_date >= ? GROUP BY DATE_FORMAT(payment_date, '%Y-%m') ORDER BY month",
                java.sql.Date.valueOf(LocalDate.now().minusMonths(5).withDayOfMonth(1)));
    }

    public long count() {
        Long count = jdbc.queryForObject("SELECT COUNT(*) FROM payments", Long.class);
        return count == null ? 0 : count;
    }
}
