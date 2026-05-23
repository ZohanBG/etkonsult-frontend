'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AlertCircle, Loader2 } from 'lucide-react';
import { CreateVehicleData, CreateOwnerData, Vehicle } from '@/types/vehicle';
import { OwnerSection } from './OwnerSection';
import { ImageUpload } from './ImageUpload';
import { apiClient } from '@/lib/api-client';

interface VehicleFormProps {
  onSuccess?: (vehicle: Vehicle) => void;
}

interface FormErrors {
  [key: string]: string;
}

export function VehicleForm({ onSuccess }: VehicleFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<FormErrors>({});
  const [createdVehicleId, setCreatedVehicleId] = useState<string | null>(null);

  // Vehicle form data
  const [vehicleData, setVehicleData] = useState<CreateVehicleData>({
    talonNumber: '',
    registrationNumber: '',
    engineCapacity: '',
    powerKW: '',
    purpose: 'Лични нужди',
    rightHandDrive: false,
  });

  // Owner data (either existing ID or new owner)
  const [selectedOwnerId, setSelectedOwnerId] = useState<string | null>(null);
  const [newOwner, setNewOwner] = useState<CreateOwnerData | null>(null);

  // Images to upload after vehicle is created
  const [imagesToUpload, setImagesToUpload] = useState<File[]>([]);

  const handleInputChange = (field: keyof CreateVehicleData, value: string) => {
    setVehicleData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[field];
        return newErrors;
      });
    }
  };

  const validateForm = (): boolean => {
    const newErrors: FormErrors = {};

    if (!vehicleData.talonNumber.trim()) {
      newErrors.talonNumber = 'Талон № е задължителен';
    }

    if (!vehicleData.registrationNumber.trim()) {
      newErrors.registrationNumber = 'Регистрационният номер е задължителен';
    } else if (!/^(?:[A-ZА-Я]{1,2}\d{4}[A-ZА-Я]{1,2}|[A-ZА-Я]{2}\d{3,7})$/i.test(vehicleData.registrationNumber)) {
      newErrors.registrationNumber = 'Невалиден формат (пример: СА1234АВ — кола, СА1234А — мотор, СА12345 — трактор)';
    }

    if (!vehicleData.engineCapacity.trim()) {
      newErrors.engineCapacity = 'Обем на двигателя е задължителен';
    }

    if (!vehicleData.powerKW.trim()) {
      newErrors.powerKW = 'Мощност е задължително поле';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const submitData: CreateVehicleData = {
        ...vehicleData,
      };

      if (selectedOwnerId) {
        submitData.ownerId = selectedOwnerId;
      } else if (newOwner) {
        submitData.owner = newOwner;
      }

      const vehicle = await apiClient.post<Vehicle>('/vehicles', submitData);
      setCreatedVehicleId(vehicle.id);

      if (imagesToUpload.length > 0) {
        const formData = new FormData();
        imagesToUpload.forEach(file => {
          formData.append('images', file);
        });
        await apiClient.upload(`/uploads/vehicles/${vehicle.id}/images`, formData);
      }

      onSuccess?.(vehicle);
      resetForm();

    } catch (err) {
      console.error('Error creating vehicle:', err);
      setError(err instanceof Error ? err.message : 'Грешка при създаване на МПС');
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setVehicleData({
      talonNumber: '',
      registrationNumber: '',
      engineCapacity: '',
      powerKW: '',
      purpose: 'Лични нужди',
      rightHandDrive: false,
    });
    setSelectedOwnerId(null);
    setNewOwner(null);
    setImagesToUpload([]);
    setCreatedVehicleId(null);
    setErrors({});
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Column - Vehicle Data */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Основна информация</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="talonNumber">
                    Талон № <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="talonNumber"
                    value={vehicleData.talonNumber}
                    onChange={(e) => handleInputChange('talonNumber', e.target.value)}
                    placeholder="123456789"
                    className={errors.talonNumber ? 'border-red-500' : ''}
                  />
                  {errors.talonNumber && (
                    <p className="text-sm text-red-500">{errors.talonNumber}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="registrationNumber">
                    Рег. номер <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="registrationNumber"
                    value={vehicleData.registrationNumber}
                    onChange={(e) => handleInputChange('registrationNumber', e.target.value.toUpperCase())}
                    placeholder="СА1234АВ"
                    className={errors.registrationNumber ? 'border-red-500' : ''}
                  />
                  {errors.registrationNumber && (
                    <p className="text-sm text-red-500">{errors.registrationNumber}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="engineCapacity">
                    Обем на двигателя (см³) <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="engineCapacity"
                    value={vehicleData.engineCapacity}
                    onChange={(e) => handleInputChange('engineCapacity', e.target.value)}
                    placeholder="1998"
                    className={errors.engineCapacity ? 'border-red-500' : ''}
                  />
                  {errors.engineCapacity && (
                    <p className="text-sm text-red-500">{errors.engineCapacity}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="powerKW">
                    Мощност (kW) <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="powerKW"
                    value={vehicleData.powerKW}
                    onChange={(e) => handleInputChange('powerKW', e.target.value)}
                    placeholder="110"
                    className={errors.powerKW ? 'border-red-500' : ''}
                  />
                  {errors.powerKW && (
                    <p className="text-sm text-red-500">{errors.powerKW}</p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column - Owner + Images */}
        <div className="space-y-6">
          <OwnerSection
            selectedOwnerId={selectedOwnerId}
            onSelectOwner={setSelectedOwnerId}
            newOwner={newOwner}
            onNewOwnerChange={setNewOwner}
          />

          <ImageUpload
            files={imagesToUpload}
            onFilesChange={setImagesToUpload}
          />
        </div>
      </div>

      {/* Submit Button */}
      <div className="flex justify-end gap-4">
        <Button type="button" variant="outline" onClick={resetForm} disabled={isSubmitting}>
          Изчисти
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isSubmitting ? 'Запазване...' : 'Запази МПС'}
        </Button>
      </div>
    </form>
  );
}
