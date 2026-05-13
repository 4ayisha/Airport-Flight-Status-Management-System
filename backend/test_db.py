import sqlite3

conn = sqlite3.connect('../database/airport.db')

cursor = conn.cursor()

cursor.execute("SELECT * FROM flights")

flights = cursor.fetchall()

for flight in flights:
    print(flight)

conn.close()

cursor.execute("SQL QUERY HERE")