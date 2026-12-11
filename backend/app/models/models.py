from sqlalchemy import Column, Integer, String, Float, ForeignKey, Text, DateTime, Date
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database.database import Base

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    role = Column(String(50), default="farmer")
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    crops = relationship("Crop", back_populates="owner")
    disease_predictions = relationship("DiseasePrediction", back_populates="user")
    yield_predictions = relationship("YieldPrediction", back_populates="user")


class Crop(Base):
    __tablename__ = "crops"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    crop_name = Column(String(100), nullable=False)
    land_area = Column(Float)
    location = Column(String(255))
    soil_type = Column(String(100))
    sowing_date = Column(Date)
    irrigation_method = Column(String(100))
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    owner = relationship("User", back_populates="crops")
    disease_predictions = relationship("DiseasePrediction", back_populates="crop")
    yield_predictions = relationship("YieldPrediction", back_populates="crop")


class DiseasePrediction(Base):
    __tablename__ = "disease_predictions"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    crop_id = Column(Integer, ForeignKey("crops.id", ondelete="SET NULL"))
    image_url = Column(String(255))
    disease_name = Column(String(255), nullable=False)
    confidence = Column(Float, nullable=False)
    symptoms = Column(Text)
    treatment = Column(Text)
    prevention = Column(Text)
    recommendations = Column(Text)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="disease_predictions")
    crop = relationship("Crop", back_populates="disease_predictions")


class YieldPrediction(Base):
    __tablename__ = "yield_predictions"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    crop_id = Column(Integer, ForeignKey("crops.id", ondelete="CASCADE"))
    expected_yield = Column(Float, nullable=False)
    confidence = Column(Float, nullable=False)
    yield_category = Column(String(50))
    important_factors = Column(Text)
    recommendations = Column(Text)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="yield_predictions")
    crop = relationship("Crop", back_populates="yield_predictions")


class WeatherRecord(Base):
    __tablename__ = "weather_records"
    id = Column(Integer, primary_key=True, index=True)
    location = Column(String(255), nullable=False)
    temperature = Column(Float)
    humidity = Column(Float)
    rainfall = Column(Float)
    wind_speed = Column(Float)
    condition_description = Column(String(255))
    recorded_at = Column(DateTime(timezone=True), server_default=func.now())
