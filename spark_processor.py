import os
import requests
from pyspark.sql import SparkSession
from pyspark.sql.functions import col, from_json
from pyspark.sql.types import StructType, StructField, DoubleType, StringType

# Fix python path for Spark
os.environ["PYSPARK_PYTHON"] = "python"
os.environ["PYSPARK_DRIVER_PYTHON"] = "python"

# Start Spark
spark = SparkSession.builder \
    .appName("RealTimeAnomalyDetection") \
    .config("spark.sql.shuffle.partitions", "2") \
    .master("local[*]") \
    .getOrCreate()

spark.sparkContext.setLogLevel("WARN")

# Schema
schema = StructType([
    StructField("timestamp", StringType(), True),
    StructField("cpu_usage", DoubleType(), True),
    StructField("memory_usage", DoubleType(), True)
])

# Read socket stream
lines = spark.readStream \
    .format("socket") \
    .option("host", "127.0.0.1") \
    .option("port", 9999) \
    .load()

# Parse JSON
parsed_df = lines.select(from_json(col("value"), schema).alias("data")).select("data.*")

# Detect anomaly
processed_df = parsed_df.withColumn("is_anomaly", col("cpu_usage") > 80)

# Send batch to backend
def send_to_backend(df, epoch_id):

    df.show()   # Debug output

    records = df.collect()
    payload = []

    for row in records:
        payload.append({
            "timestamp": row.timestamp,
            "cpu_usage": row.cpu_usage,
            "memory_usage": row.memory_usage,
            "is_anomaly": row.is_anomaly
        })

    if payload:
        try:
            requests.post("http://127.0.0.1:8000/ingest", json=payload, timeout=2)
            print(f"Sent batch {epoch_id} with {len(payload)} records")
        except Exception as e:
            print("Backend error:", e)

# Start streaming
query = processed_df.writeStream \
    .foreachBatch(send_to_backend) \
    .outputMode("append") \
    .trigger(processingTime="1 seconds") \
    .start()

query.awaitTermination()