# Architecture

## Historical Ball Storage and Retention

### Decision

Retain all historical ball occurrences throughout the
challenge evaluation period, subject to storage monitoring.

### Storage Optimization

Detailed delivery facts are stored once in ScriptBall.
Each Ball occurrence references its corresponding script
delivery instead of duplicating all cricket information.

### Production Measurements — December 21, 2026

- Stored deliveries: 6,946
- Ball table and indexes: 942,080 bytes
- Average storage per delivery: 135.63 bytes
- Total database size: 12,441,267 bytes
- Observed average delivery interval: 2.001 seconds
- Missing sequence numbers: 0

### Projected Growth

At one delivery every two seconds:

- 43,200 deliveries per day
- Approximately 5.86 MB of ball storage per day
- Approximately 240 MB of additional ball storage
  over 41 days

Projected total database size is approximately 253 MB,
excluding future feature growth.

### Replay Memory Management

Historical REST responses use cursor-based batches
of 500 deliveries, a fixed high-water sequence number,
and HTTP backpressure handling.

WebSocket replay also uses bounded batches and
buffers concurrent live deliveries.

### Trade-offs

- Full retention preserves historical replay semantics.
- Storage grows linearly with generated deliveries.
- Large replay requests still consume bandwidth and time.
- Storage must be monitored throughout the evaluation.
- Retention policies will only be introduced if necessary
  and compatible with challenge requirements.