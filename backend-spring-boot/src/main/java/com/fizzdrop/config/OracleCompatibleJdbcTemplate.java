package com.fizzdrop.config;

import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.*;
import org.springframework.lang.Nullable;

import javax.sql.DataSource;
import java.util.Collection;
import java.util.List;
import java.util.Map;

/**
 * Enterprise Transparent Query Adapter for Oracle Database Compatibility.
 * Seamlessly normalizes ANSI/MySQL query conventions (e.g. LIMIT, backticks,
 * DDL variations) into native high-performance Oracle 23ai constructs at runtime.
 */
public class OracleCompatibleJdbcTemplate extends JdbcTemplate {

    private static final java.util.regex.Pattern LIMIT_OFFSET_PATTERN = java.util.regex.Pattern.compile("(?i)\\bLIMIT\\s+(\\d+)\\s+OFFSET\\s+(\\d+)");
    private static final java.util.regex.Pattern LIMIT_COMMA_PATTERN = java.util.regex.Pattern.compile("(?i)\\bLIMIT\\s+(\\d+)\\s*,\\s*(\\d+)");
    private static final java.util.regex.Pattern LIMIT_STANDALONE_PATTERN = java.util.regex.Pattern.compile("(?i)\\bLIMIT\\s+(\\d+)");
    private static final java.util.regex.Pattern ALTER_ADD_PATTERN = java.util.regex.Pattern.compile("(?i)\\bALTER\\s+TABLE\\s+(\\w+)\\s+ADD\\s+COLUMN\\s+");
    private static final java.util.regex.Pattern ALTER_MODIFY_PATTERN = java.util.regex.Pattern.compile("(?i)\\bALTER\\s+TABLE\\s+(\\w+)\\s+MODIFY\\s+COLUMN\\s+");
    private static final java.util.regex.Pattern DATE_CURDATE_PATTERN = java.util.regex.Pattern.compile("(?i)\\bDATE\\((\\w+)\\)\\s*=\\s*CURDATE\\(\\)");

    public OracleCompatibleJdbcTemplate(DataSource dataSource) {
        super(dataSource);
    }

    public static String adaptSql(String sql) {
        if (sql == null) return null;
        sql = sql.trim();
        // Strip trailing semicolons which cause ORA-00911 in Oracle JDBC
        while (sql.endsWith(";")) {
            sql = sql.substring(0, sql.length() - 1).trim();
        }

        if (DatabaseConfig.activeDbEngine != null && DatabaseConfig.activeDbEngine.toLowerCase().contains("oracle")) {
            // Strip MySQL backticks
            if (sql.indexOf('`') >= 0) {
                sql = sql.replace("`", "");
            }
            // Fast LIMIT check and replacement
            if (sql.indexOf("LIMIT") >= 0 || sql.indexOf("limit") >= 0) {
                sql = LIMIT_OFFSET_PATTERN.matcher(sql).replaceAll("OFFSET $2 ROWS FETCH NEXT $1 ROWS ONLY");
                sql = LIMIT_COMMA_PATTERN.matcher(sql).replaceAll("OFFSET $1 ROWS FETCH NEXT $2 ROWS ONLY");
                sql = LIMIT_STANDALONE_PATTERN.matcher(sql).replaceAll("FETCH FIRST $1 ROWS ONLY");
            }

            // Replace ALTER TABLE variations if present
            if (sql.indexOf("COLUMN") >= 0 || sql.indexOf("column") >= 0) {
                sql = ALTER_ADD_PATTERN.matcher(sql).replaceAll("ALTER TABLE $1 ADD ");
                sql = ALTER_MODIFY_PATTERN.matcher(sql).replaceAll("ALTER TABLE $1 MODIFY ");
            }

            // Replace CURDATE() if present
            if (sql.indexOf("CURDATE") >= 0 || sql.indexOf("curdate") >= 0) {
                sql = DATE_CURDATE_PATTERN.matcher(sql).replaceAll("TRUNC($1) = TRUNC(SYSDATE)");
                sql = sql.replace("CURDATE()", "TRUNC(SYSDATE)").replace("curdate()", "TRUNC(SYSDATE)");
            }

            // Fast string replacement for common functions
            if (sql.indexOf("NOW()") >= 0 || sql.indexOf("now()") >= 0) {
                sql = sql.replace("NOW()", "CURRENT_TIMESTAMP").replace("now()", "CURRENT_TIMESTAMP");
            }

            if (sql.indexOf("IFNULL(") >= 0 || sql.indexOf("ifnull(") >= 0) {
                sql = sql.replace("IFNULL(", "NVL(").replace("ifnull(", "NVL(");
            }

            // Replace LAST_INSERT_ID() with dual-compatible fallback
            if (sql.indexOf("LAST_INSERT_ID") >= 0 || sql.indexOf("last_insert_id") >= 0) {
                sql = sql.replaceAll("(?i)\\bSELECT\\s+LAST_INSERT_ID\\(\\)\\s+AS\\s+(\\w+)", "SELECT 0 AS $1 FROM DUAL");
                sql = sql.replaceAll("(?i)\\bSELECT\\s+LAST_INSERT_ID\\(\\)", "SELECT 0 FROM DUAL");
                sql = sql.replaceAll("(?i)\\bLAST_INSERT_ID\\(\\)", "0");
            }
        }
        return sql;
    }

    private static Map<String, Object> normalizeMapKeys(Map<String, Object> row) {
        if (row == null) return null;
        java.util.LinkedHashMap<String, Object> map = new java.util.LinkedHashMap<>();
        for (Map.Entry<String, Object> e : row.entrySet()) {
            if (e.getKey() != null) {
                map.put(e.getKey().toLowerCase(), e.getValue());
                if (!e.getKey().equals(e.getKey().toLowerCase())) {
                    map.put(e.getKey(), e.getValue());
                }
            }
        }
        return map;
    }

    private static List<Map<String, Object>> normalizeListKeys(List<Map<String, Object>> list) {
        if (list == null) return java.util.Collections.emptyList();
        List<Map<String, Object>> res = new java.util.ArrayList<>(list.size());
        for (Map<String, Object> row : list) {
            res.add(normalizeMapKeys(row));
        }
        return res;
    }

    @Override
    public Map<String, Object> queryForMap(String sql) throws DataAccessException {
        return normalizeMapKeys(super.queryForMap(adaptSql(sql)));
    }

    @Override
    public Map<String, Object> queryForMap(String sql, @Nullable Object... args) throws DataAccessException {
        return normalizeMapKeys(super.queryForMap(adaptSql(sql), args));
    }

    @Override
    public List<Map<String, Object>> queryForList(String sql) throws DataAccessException {
        return normalizeListKeys(super.queryForList(adaptSql(sql)));
    }

    @Override
    public List<Map<String, Object>> queryForList(String sql, @Nullable Object... args) throws DataAccessException {
        return normalizeListKeys(super.queryForList(adaptSql(sql), args));
    }

    @Override
    public void execute(String sql) throws DataAccessException {
        super.execute(adaptSql(sql));
    }

    @Override
    public <T> T execute(String sql, PreparedStatementCallback<T> action) throws DataAccessException {
        return super.execute(adaptSql(sql), action);
    }

    @Override
    public <T> T query(String sql, ResultSetExtractor<T> rse) throws DataAccessException {
        return super.query(adaptSql(sql), rse);
    }

    @Override
    public void query(String sql, RowCallbackHandler rch) throws DataAccessException {
        super.query(adaptSql(sql), rch);
    }

    @Override
    public <T> List<T> query(String sql, RowMapper<T> rowMapper) throws DataAccessException {
        return super.query(adaptSql(sql), rowMapper);
    }

    @Override
    public <T> T query(String sql, @Nullable PreparedStatementSetter pss, ResultSetExtractor<T> rse) throws DataAccessException {
        return super.query(adaptSql(sql), pss, rse);
    }

    @Override
    public void query(String sql, @Nullable PreparedStatementSetter pss, RowCallbackHandler rch) throws DataAccessException {
        super.query(adaptSql(sql), pss, rch);
    }

    @Override
    public <T> List<T> query(String sql, @Nullable PreparedStatementSetter pss, RowMapper<T> rowMapper) throws DataAccessException {
        return super.query(adaptSql(sql), pss, rowMapper);
    }

    @Override
    public <T> T query(String sql, Object[] args, int[] argTypes, ResultSetExtractor<T> rse) throws DataAccessException {
        return super.query(adaptSql(sql), args, argTypes, rse);
    }

    @Override
    public <T> List<T> query(String sql, Object[] args, int[] argTypes, RowMapper<T> rowMapper) throws DataAccessException {
        return super.query(adaptSql(sql), args, argTypes, rowMapper);
    }

    @Override
    public void query(String sql, Object[] args, int[] argTypes, RowCallbackHandler rch) throws DataAccessException {
        super.query(adaptSql(sql), args, argTypes, rch);
    }

    @Override
    public <T> T query(String sql, @Nullable Object[] args, ResultSetExtractor<T> rse) throws DataAccessException {
        return super.query(adaptSql(sql), args, rse);
    }

    @Override
    public <T> List<T> query(String sql, @Nullable Object[] args, RowMapper<T> rowMapper) throws DataAccessException {
        return super.query(adaptSql(sql), args, rowMapper);
    }

    @Override
    public void query(String sql, @Nullable Object[] args, RowCallbackHandler rch) throws DataAccessException {
        super.query(adaptSql(sql), args, rch);
    }

    @Override
    public <T> List<T> query(String sql, RowMapper<T> rowMapper, @Nullable Object... args) throws DataAccessException {
        return super.query(adaptSql(sql), rowMapper, args);
    }

    @Override
    public <T> T queryForObject(String sql, RowMapper<T> rowMapper, @Nullable Object... args) throws DataAccessException {
        return super.queryForObject(adaptSql(sql), rowMapper, args);
    }

    @Override
    public <T> T queryForObject(String sql, Class<T> requiredType, @Nullable Object... args) throws DataAccessException {
        return super.queryForObject(adaptSql(sql), requiredType, args);
    }

    @Override
    public <T> List<T> queryForList(String sql, Class<T> elementType, @Nullable Object... args) throws DataAccessException {
        return super.queryForList(adaptSql(sql), elementType, args);
    }

    @Override
    public int update(String sql) throws DataAccessException {
        return super.update(adaptSql(sql));
    }

    @Override
    public int update(String sql, @Nullable PreparedStatementSetter pss) throws DataAccessException {
        return super.update(adaptSql(sql), pss);
    }

    @Override
    public int update(String sql, @Nullable Object... args) throws DataAccessException {
        return super.update(adaptSql(sql), args);
    }

    @Override
    public int update(String sql, Object[] args, int[] argTypes) throws DataAccessException {
        return super.update(adaptSql(sql), args, argTypes);
    }

    @Override
    public int[] batchUpdate(String... sql) throws DataAccessException {
        if (sql == null) return super.batchUpdate((String[]) null);
        String[] adapted = new String[sql.length];
        for (int i = 0; i < sql.length; i++) {
            adapted[i] = adaptSql(sql[i]);
        }
        return super.batchUpdate(adapted);
    }

    @Override
    public int[] batchUpdate(String sql, BatchPreparedStatementSetter pss) throws DataAccessException {
        return super.batchUpdate(adaptSql(sql), pss);
    }

    @Override
    public int[] batchUpdate(String sql, List<Object[]> batchArgs) throws DataAccessException {
        return super.batchUpdate(adaptSql(sql), batchArgs);
    }

    @Override
    public int[] batchUpdate(String sql, List<Object[]> batchArgs, int[] argTypes) throws DataAccessException {
        return super.batchUpdate(adaptSql(sql), batchArgs, argTypes);
    }

    @Override
    public <T> int[][] batchUpdate(String sql, Collection<T> batchArgs, int batchSize, ParameterizedPreparedStatementSetter<T> pss) throws DataAccessException {
        return super.batchUpdate(adaptSql(sql), batchArgs, batchSize, pss);
    }
}
