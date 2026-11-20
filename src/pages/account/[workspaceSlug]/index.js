import { useState, useRef, useEffect, useCallback } from 'react';
import {
  CheckIcon,
  ChevronDownIcon,
  DocumentIcon,
  InformationCircleIcon,
  UserIcon,
} from '@heroicons/react/outline';
import {
  Accreditation,
  Enrollment,
  Fees,
  Gender,
  GradeLevel,
  GuardianType,
  PaymentType,
  PreviousSchoolType,
  Program,
  Religion,
} from '@prisma/client';
import PhoneInput from 'react-phone-input-2';
import 'react-phone-input-2/lib/style.css';
import crypto from 'crypto';
import differenceInYears from 'date-fns/differenceInYears';
import format from 'date-fns/format';
import { ref, getDownloadURL, uploadBytesResumable } from 'firebase/storage';
import Link from 'next/link';
import DatePicker from 'react-datepicker';
import toast from 'react-hot-toast';
import { mutate } from 'swr';
import SignatureCanvas from 'react-signature-canvas';
import phil, {
  getBarangayByMun,
  getCityMunByProvince,
  provinces,
} from 'phil-reg-prov-mun-brgy';
import zip from 'zipcodes-ph';
import Button from '@/components/Button';
import Card from '@/components/Card';
import Content from '@/components/Content/index';
import Meta from '@/components/Meta/index';
import Modal from '@/components/Modal';
import { PaymentPoliciesText, PaymentPolicySignatureSection } from '@/components/PaymentPolicies';
import AgreementReadGate from '@/components/AgreementReadGate';
import EnrollmentUpdateAnnouncement from '@/components/EnrollmentUpdateAnnouncement';
import OrientationGate from '@/components/OrientationGate';
import {
  EnrollmentAgreementSignatureSection,
  MediaConsentSection,
  ParentPartnershipAgreementContent,
} from '@/components/ParentPartnershipAgreement';
import { AccountLayout } from '@/layouts/index';
import { storage } from '@/lib/client/firebase';
import api from '@/lib/common/api';
import sanityClient from '@/lib/server/sanity';
import { useWorkspace } from '@/providers/workspace';
import {
  ACCREDITATION,
  COTTAGE_TYPE,
  ENROLLMENT_TYPE,
  FEES,
  GRADE_LEVEL,
  GRADE_LEVEL_GROUPS,
  GRADE_LEVEL_TYPES,
  PAYMENT_TYPE,
  PREVIOUS_SCHOOL_TYPE,
  PROGRAM,
  RELIGION,
  SCHOOL_YEAR,
  getMonthIndexForSchoolYear,
  calculateMonthlyPayment,
  GRADE_TO_FORM_MAP,
  LOCAL_ACCREDITATION_CLOSED_MESSAGE,
  DUAL_ACCREDITATION_CLOSED_MESSAGE,
  gradeCanHaveCottageSlots,
  isLocalAccreditationClosed,
  isDualAccreditationClosed,
} from '@/utils/constants';
import Image from 'next/image';
import { getSession } from 'next-auth/react';
import { getGuardianInformation } from '@/prisma/services/user';
import ReCAPTCHA from 'react-google-recaptcha';
import { PortableText } from '@portabletext/react';

const steps = [
  'Student Information',
  'Program and Accreditation',
  'School Fees',
];

const payments = [
  'downPayment',
  'secondPayment',
  'thirdPayment',
  'fourthPayment',
  'fifthPayment',
  'sixthPayment',
  'seventhPayment',
  'eighthPayment',
  'ninthPayment',
];

const Workspace = ({ guardian, schoolFees, programs, userEmail }) => {
  const { workspace } = useWorkspace();
  const [step, setStep] = useState(0);
  const [viewFees, setViewFees] = useState(false);
  const [isSubmittingCode, setSubmittingCodeState] = useState(false);
  const [isSubmitting, setSubmittingState] = useState(false);
  const [captchaValue, setCaptchaValue] = useState(null);
  const recaptchaRef = useRef(null);
  const [review, setReviewVisibility] = useState(false);
  const [agree, setAgree] = useState(false);
  const [mediaConsent, setMediaConsent] = useState(null);
  const [hasReadPartnershipAgreement, setHasReadPartnershipAgreement] =
    useState(false);
  const [partnershipAgreementReadAt, setPartnershipAgreementReadAt] =
    useState(null);
  const [partnershipAgreementModalOpen, setPartnershipAgreementModalOpen] =
    useState(false);
  const [hasReadPaymentPolicies, setHasReadPaymentPolicies] = useState(false);
  const [paymentPoliciesReadAt, setPaymentPoliciesReadAt] = useState(null);
  const [paymentPoliciesModalOpen, setPaymentPoliciesModalOpen] = useState(false);
  const sigCanvas = useRef({});
  const enrollmentSigCanvas = useRef({});
  const clearSignature = () => {
    sigCanvas.current.clear();
  };
  const [firstName, setFirstName] = useState('');
  const [middleName, setMiddleName] = useState('');
  const [lastName, setLastName] = useState('');
  const [gender, setGender] = useState(Gender.FEMALE);
  const [religion, setReligion] = useState(Religion.ROMAN_CATHOLIC);
  const [reason, setReason] = useState('');
  const [specialNeeds, setSpecialNeeds] = useState('');
  const [specialRadio, setSpecialRadio] = useState('');
  const [enrollmentType, setEnrollmentType] = useState(Enrollment.NEW);
  const [incomingGradeLevel, setIncomingGradeLevel] = useState(
    GradeLevel.PRESCHOOL,
  );
  const [schoolYear, setSchoolYear] = useState('');
  const [gradeSelectionReady, setGradeSelectionReady] = useState(false);
  const [orientationComplete, setOrientationComplete] = useState(false);
  const [completedOrientationKey, setCompletedOrientationKey] = useState('');
  const [formerSchoolName, setFormerSchoolName] = useState('');
  const [formerSchoolAddress, setFormerSchoolAddress] = useState('');
  const [program, setProgram] = useState(Program.HOMESCHOOL_PROGRAM);
  const [cottageType, setCottageType] = useState(null);
  const [cottageSlotId, setCottageSlotId] = useState(null);
  const [cottageSlots, setCottageSlots] = useState([]);
  const [cottageSlotsAvailable, setCottageSlotsAvailable] = useState(false);
  const [accreditation, setAccreditation] = useState(null);
  const [payment, setPayment] = useState(null);
  const [fee, setFee] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState(0);
  const [birthDate, setBirthDate] = useState(new Date());
  const [paymentMethod, setPaymentMethod] = useState(null);

  const [pictureProgress, setPictureProgress] = useState(0);
  const [birthCertificateProgress, setBirthCertificateProgress] = useState(0);
  const [reportCardProgress, setReportCardProgress] = useState(0);
  const [gapYearProgress, setGapYearProgress] = useState(0);
  const [lrnFormProgress, setLrnFormProgress] = useState(0);
  const [idPictureProgress, setIdPictureProgress] = useState(0);
  const [signatureProgress, setSignatureProgress] = useState(0);
  const [pictureLink, setPictureLink] = useState(null);
  const [birthCertificateLink, setBirthCertificateLink] = useState(null);
  const [reportCardLink, setReportCardLink] = useState(null);
  const [gapYearAgreementLink, setGapYearAgreementLink] = useState(null);
  const [lrnProvisionFormLink, setLrnProvisionFormLink] = useState(null);
  const [previousSchoolType, setPreviousSchoolType] = useState('');
  const [gapYearExpanded, setGapYearExpanded] = useState(false);
  const [lrnExpanded, setLrnExpanded] = useState(false);
  const [idPictureLink, setIdPictureLink] = useState(null);
  const [signatureLink, setSignatureLink] = useState(null);
  const [enrollmentAgreementSignatureLink, setEnrollmentAgreementSignatureLink] =
    useState(null);
  const [enrollmentAgreementSignatureDate, setEnrollmentAgreementSignatureDate] =
    useState(null);
  const [enrollmentSignatureProgress, setEnrollmentSignatureProgress] =
    useState(0);
  const [discountCode, setDiscountCode] = useState('');
  const [discount, setDiscount] = useState(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [selectedProvince, setSelectedProvince] = useState('');
  const [selectedCity, setSelectedCity] = useState('');
  const [selectedBarangay, setSelectedBarangay] = useState('');
  const [isBarangay, setIsBarangay] = useState(false);
  const [isCity, setIsCity] = useState(false);
  const [cities, setCities] = useState([]);
  const [barangays, setBarangays] = useState([]);
  const [zipCode, setZipCode] = useState('');

  const [primaryGuardianName, setPrimaryGuardianName] = useState(
    guardian?.primaryGuardianName || '',
  );
  const [primaryGuardianOccupation, setPrimaryGuardianOccupation] = useState(
    guardian?.primaryGuardianOccupation || '',
  );
  const [primaryGuardianType, setPrimaryGuardianType] = useState(
    guardian?.primaryGuardianType || GuardianType.MOTHER,
  );
  const [primaryGuardianProfile, setPrimaryGuardianProfile] = useState(
    guardian?.primaryGuardianProfile || '',
  );
  const [secondaryGuardianName, setSecondaryGuardianName] = useState(
    guardian?.secondaryGuardianName || '',
  );
  const [secondaryGuardianOccupation, setSecondaryGuardianOccupation] =
    useState(guardian?.secondaryGuardianOccupation || '');
  const [secondaryGuardianType, setSecondaryGuardianType] = useState(
    guardian?.secondaryGuardianType || GuardianType.MOTHER,
  );
  const [secondaryGuardianProfile, setSecondaryGuardianProfile] = useState(
    guardian?.secondaryGuardianProfile || '',
  );
  const [mobileNumber, setMobileNumber] = useState('');
  const [validMobileNumber, setValidMobileNumber] = useState(false);
  const [telephoneNumber, setTelephoneNumber] = useState(
    guardian?.telephoneNumber || '',
  );
  const [anotherEmail, setAnotherEmail] = useState(
    guardian?.anotherEmail || '',
  );
  const [address1, setAddress1] = useState('');
  const [address2, setAddress2] = useState('');
  const [isInternationalAddress, setIsInternationalAddress] = useState(null);
  const [internationalAddressCountry, setInternationalAddressCountry] =
    useState('');
  const [internationalAddressFull, setInternationalAddressFull] = useState('');
  const [primaryTeacherName, setPrimaryTeacherName] = useState('');
  const [primaryTeacherAge, setPrimaryTeacherAge] = useState('');
  const [primaryTeacherEducation, setPrimaryTeacherEducation] = useState('');
  const [primaryTeacherProfile, setPrimaryTeacherProfile] = useState('');
  const [primaryTeacherRelationship, setPrimaryTeacherRelatiosnship] =
    useState('');
  const [formerRegistrar, setFormerRegistrar] = useState('');
  const [formerRegistrarEmail, setFormerRegistrarEmail] = useState('');
  const [formerRegistrarNumber, setFormerRegistrarNumber] = useState('');
  const [paymentLink, setPaymentLink] = useState(null);
  const [filteredProgram, setFilteredProgram] = useState(null);

  const [idPictureFrontProgress, setIdPictureFrontProgress] = useState(0);
  const [idPictureBackProgress, setIdPictureBackProgress] = useState(0);
  const [idPictureFrontLink, setIdPictureFrontLink] = useState(null);
  const [idPictureBackLink, setIdPictureBackLink] = useState(null);

  // Bank transfer modal state variables
  const [showBankTransferModal, setShowBankTransferModal] = useState(false);
  const [paymentProofFile, setPaymentProofFile] = useState(null);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [transactionId, setTransactionId] = useState(null);
  const handlePrimaryGuardianName = (event) =>
    setPrimaryGuardianName(event.target.value);
  const handlePrimaryGuardianOccupation = (event) =>
    setPrimaryGuardianOccupation(event.target.value);
  const handlePrimaryGuardianType = (event) =>
    setPrimaryGuardianType(event.target.value);
  const handlePrimaryGuardianProfile = (event) =>
    setPrimaryGuardianProfile(event.target.value);
  const handleSecondaryGuardianName = (event) =>
    setSecondaryGuardianName(event.target.value);
  const handleSecondaryGuardianOccupation = (event) =>
    setSecondaryGuardianOccupation(event.target.value);
  const handleSecondaryGuardianType = (event) =>
    setSecondaryGuardianType(event.target.value);
  const handleSecondaryGuardianProfile = (event) =>
    setSecondaryGuardianProfile(event.target.value);
  const handleMobileNumber = (value, countryData) => {
    // Ensure countryData is valid before accessing properties
    let valid = validNumber(value, countryData);
    if (countryData && countryData.countryCode === 'ph') {
      if (valid === true) {
        setMobileNumber(value);
        setValidMobileNumber(true);
      } else {
        setMobileNumber('');
        setValidMobileNumber(false);
      }
    } else {
      setMobileNumber(value);
      setValidMobileNumber(true);
    }
  };
  const validNumber = (value, countryData) => {
    if (
      countryData &&
      countryData.countryCode === 'ph' &&
      value.length === 12
    ) {
      return true;
    } else if (countryData.countryCode !== 'ph') {
      return true;
    } else {
      return false;
    }
  };

  const handleTelephoneNumber = (event) =>
    setTelephoneNumber(event.target.value);
  const handleAnotherEmail = (event) => setAnotherEmail(event.target.value);
  const handleAddress1 = (event) => setAddress1(event.target.value);
  const handleAddress2 = (event) => setAddress2(event.target.value);
  const handleInternationalAddressToggle = (event) => {
    const hasInternationalAddress = event.target.value === 'true';
    setIsInternationalAddress(hasInternationalAddress);
    if (!hasInternationalAddress) {
      setInternationalAddressCountry('');
      setInternationalAddressFull('');
    }
  };
  const handleInternationalAddressCountry = (event) =>
    setInternationalAddressCountry(event.target.value);
  const handleInternationalAddressFull = (event) =>
    setInternationalAddressFull(event.target.value);
  const handlePrimaryTeacherName = (event) =>
    setPrimaryTeacherName(event.target.value);
  const handlePrimaryTeacherAge = (event) =>
    setPrimaryTeacherAge(event.target.value);
  const handlePrimaryTeacherEducation = (event) =>
    setPrimaryTeacherEducation(event.target.value);
  const handlePrimaryTeacherProfile = (event) =>
    setPrimaryTeacherProfile(event.target.value);
  const handlePrimaryTeacherRelationship = (event) =>
    setPrimaryTeacherRelatiosnship(event.target.value);
  const handleFormerRegistrarNumber = (event) =>
    setFormerRegistrarNumber(event.target.value);
  const handleFormerRegistrarEmail = (event) =>
    setFormerRegistrarEmail(event.target.value);
  const handleFormerRegistrar = (event) =>
    setFormerRegistrar(event.target.value);
  const handleIsBarangay = () => {
    setIsBarangay((prev) => !prev);
  };
  const handleIsCity = () => {
    setIsCity((prev) => !prev);
  };
  const handleBarangayChangeInput = (event) =>
    setSelectedBarangay(event.target.value);
  const handleCityChangeInput = (event) => setSelectedCity(event.target.value);
  const handleCaptchaChange = (value) => setCaptchaValue(value);

  const updateAddress = (zip, province, city, barangay) => {
    const newAddress = `${barangay}, ${city}, ${province}, ${zip}`;
    setAddress2(newAddress);
  };

  const handleProvinceChange = (e) => {
    const province = e.target.value;
    setSelectedProvince(province);
    setZipCode('');

    const provinceData = getCityMunByProvince(province);
    setCities(provinceData || []);
    setSelectedCity('');
    setBarangays([]);
    updateAddress('', getProvinceByCode(province), '', '');
  };

  const handleCityChange = (e) => {
    const city = e.target.value;
    setSelectedCity(city);

    const cityData = getBarangayByMun(city);
    setBarangays(cityData || []);
    setSelectedBarangay('');
    updateAddress(
      zipCode,
      getProvinceByCode(selectedProvince),
      getCityMunByCode(city),
      '',
    );
  };

  const handleBarangayChange = (e) => {
    const barangay = e.target.value;
    setSelectedBarangay(barangay);
    updateAddress(
      zipCode,
      getProvinceByCode(selectedProvince),
      getCityMunByCode(selectedCity),
      barangay,
    );
  };

  const getCityMunByCode = (code) => {
    if (isNaN(code)) {
      return code;
    }
    if (code) {
      let city_mun = cities.find((loc) => loc.mun_code === code);
      let city = city_mun.name;
      if (city) {
        city = city
          .toLowerCase()
          .split(' ')
          .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
          .join(' ');
      }
      return city;
    }
  };

  const getProvinceByCode = (code) => {
    if (code) {
      let prov = provinces.find((loc) => loc.prov_code === code);
      let province = prov.name;
      if (province) {
        province = province
          .toLowerCase()
          .split(' ')
          .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
          .join(' ');
      }
      return province;
    }
  };

  useEffect(() => {
    if (enrollmentType === Enrollment.CONTINUING) {
      setFormerSchoolName('Living Pupil Homeschool');
      setFormerSchoolAddress('N/A');
      setFormerRegistrar('N/A');
      setFormerRegistrarEmail('N/A');
      setFormerRegistrarNumber('N/A');
    } else {
      setFormerSchoolName('');
      setFormerSchoolAddress('');
      setFormerRegistrar('');
      setFormerRegistrarEmail('');
      setFormerRegistrarNumber('');
    }
  }, [enrollmentType]);

  //set the zipcode
  useEffect(() => {
    let city = getCityMunByCode(selectedCity);

    if (city) {
      city = city
        .toLowerCase()
        .split(' ')
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
    }

    let zipCode = zip.reverse(city);

    setZipCode(zipCode);
  }, [selectedCity]);

  const handleZipCodeChange = (e) => {
    setZipCode(e.target.value);
  };

  useEffect(() => {
    updateAddress(
      zipCode,
      getProvinceByCode(selectedProvince),
      getCityMunByCode(selectedCity),
      selectedBarangay,
    );
  }, [zipCode]);

  useEffect(() => {
    if (
      !incomingGradeLevel ||
      !schoolYear ||
      !gradeCanHaveCottageSlots(incomingGradeLevel)
    ) {
      setCottageSlots([]);
      setCottageSlotsAvailable(false);
      setCottageSlotId(null);
      return;
    }

    let cancelled = false;

    api(
      `/api/cottage-slots?gradeLevel=${incomingGradeLevel}&schoolYear=${encodeURIComponent(schoolYear)}`,
      {
        method: 'GET',
      },
    )
      .then((response) => {
        if (cancelled) return;
        if (response.status >= 400) {
          setCottageSlots([]);
          setCottageSlotsAvailable(false);
          setCottageSlotId(null);
          return;
        }
        const data = response?.data || {};
        const slots = data.slots || [];
        setCottageSlots(slots);
        setCottageSlotsAvailable(Boolean(data.hasAvailable));
        setCottageSlotId((current) =>
          current && slots.some((slot) => slot.id === current) ? current : null,
        );
      })
      .catch(() => {
        if (cancelled) return;
        setCottageSlots([]);
        setCottageSlotsAvailable(false);
        setCottageSlotId(null);
      });

    return () => {
      cancelled = true;
    };
  }, [incomingGradeLevel, schoolYear]);

  useEffect(() => {
    if (
      program === Program.HOMESCHOOL_COTTAGE &&
      !cottageSlotsAvailable
    ) {
      setProgram(Program.HOMESCHOOL_PROGRAM);
      setCottageType(null);
      setCottageSlotId(null);
    }
  }, [program, cottageSlotsAvailable]);

  const handleOrientationComplete = useCallback(({ gradeLevel, schoolYear: completedSchoolYear }) => {
    setIncomingGradeLevel(gradeLevel);
    setSchoolYear(completedSchoolYear);
    setCompletedOrientationKey(`${gradeLevel}:${completedSchoolYear}`);
    setOrientationComplete(true);
  }, []);

  useEffect(() => {
    if (!incomingGradeLevel || !schoolYear || !completedOrientationKey) {
      return;
    }

    const key = `${incomingGradeLevel}:${schoolYear}`;
    if (completedOrientationKey !== key) {
      setOrientationComplete(false);
    }
  }, [incomingGradeLevel, schoolYear, completedOrientationKey]);

  const age = differenceInYears(new Date(), birthDate) || 0;
  const validateNext =
    orientationComplete &&
    ((step === 0 &&
      firstName.length > 0 &&
      middleName.length > 0 &&
      lastName.length > 0 &&
      reason.length > 0 &&
      specialRadio.length > 0 &&
      isInternationalAddress !== null &&
      (isInternationalAddress !== true ||
        (internationalAddressCountry.trim().length > 0 &&
          internationalAddressFull.trim().length > 0)) &&
      formerSchoolName.length > 0 &&
      formerSchoolAddress.length > 0 &&
      primaryGuardianName.length > 0 &&
      primaryGuardianOccupation.length > 0 &&
      primaryGuardianType.length > 0 &&
      primaryGuardianProfile.length > 0 &&
      secondaryGuardianName.length > 0 &&
      secondaryGuardianOccupation.length > 0 &&
      secondaryGuardianType.length > 0 &&
      secondaryGuardianProfile.length > 0 &&
      primaryTeacherName.length > 0 &&
      primaryTeacherAge.length > 0 &&
      primaryTeacherRelationship.length > 0 &&
      primaryTeacherProfile.length > 0 &&
      primaryTeacherEducation.length > 0 &&
      mobileNumber.length > 0 &&
      telephoneNumber.length > 0 &&
      anotherEmail.length > 0 &&
      address1.length > 0 &&
      address2.length > 0 &&
      (enrollmentType === 'NEW' ? formerRegistrar.length > 0 : true) &&
      (enrollmentType === 'NEW' ? formerRegistrarEmail.length > 0 : true) &&
      (enrollmentType === 'NEW' ? formerRegistrarNumber.length > 0 : true) &&
      //birthCertificateLink &&
      birthCertificateLink?.length > 0) ||
    (step === 1 &&
      accreditation !== null &&
      hasReadPartnershipAgreement &&
      mediaConsent !== null &&
      enrollmentAgreementSignatureLink?.length > 0 &&
      (program !== Program.HOMESCHOOL_COTTAGE || cottageSlotId)) ||
    (step === 2 &&
      payment !== null &&
      paymentMethod &&
      hasReadPaymentPolicies &&
      agree &&
      signatureLink?.length > 0 &&
      (program !== Program.HOMESCHOOL_COTTAGE || cottageSlotId) &&
      !isSubmittingCode));

  const programFee = programs.find((programFee) => {
    let gradeLevel = incomingGradeLevel;

    if (program === Program.HOMESCHOOL_COTTAGE) {
      if (
        [GradeLevel.GRADE_1, GradeLevel.GRADE_2, GradeLevel.GRADE_3].includes(
          incomingGradeLevel,
        )
      ) {
        gradeLevel = GRADE_LEVEL_TYPES.FORM_1;
      }

      if (
        [GradeLevel.GRADE_4, GradeLevel.GRADE_5, GradeLevel.GRADE_6].includes(
          incomingGradeLevel,
        )
      ) {
        gradeLevel = GRADE_LEVEL_TYPES.FORM_2;
      }

      if (
        [
          GradeLevel.GRADE_7,
          GradeLevel.GRADE_8,
          GradeLevel.GRADE_9,
          GradeLevel.GRADE_10,
        ].includes(incomingGradeLevel)
      ) {
        gradeLevel = GRADE_LEVEL_TYPES.FORM_3;
      }
    }

    const evaluate =
      program === Program.HOMESCHOOL_COTTAGE
        ? programFee.programType === program &&
          programFee.enrollmentType === enrollmentType &&
          programFee.gradeLevel === gradeLevel &&
          programFee.cottageType === cottageType
        : programFee.programType === program &&
          programFee.enrollmentType === enrollmentType &&
          programFee.gradeLevel === gradeLevel;

    return evaluate;
  });

  useEffect(() => {
    const result = programs.find((selectedPProgram) => {
      if (program === 'HOMESCHOOL_COTTAGE') {
        return (
          selectedPProgram.programType === program &&
          selectedPProgram.gradeLevel ===
            GRADE_TO_FORM_MAP[incomingGradeLevel] &&
          selectedPProgram.enrollmentType === enrollmentType &&
          selectedPProgram.cottageType === cottageType
        );
      } else {
        return (
          selectedPProgram.gradeLevel === incomingGradeLevel &&
          selectedPProgram.enrollmentType === enrollmentType
        );
      }
    });

    setFilteredProgram(result);
  }, [program, incomingGradeLevel, enrollmentType, cottageType]);

  const schoolFee = schoolFees.find((fee) => {
    let gradeLevel = incomingGradeLevel;

    if (program === Program.HOMESCHOOL_PROGRAM) {
      if (
        incomingGradeLevel === GradeLevel.GRADE_1 ||
        incomingGradeLevel === GradeLevel.GRADE_2 ||
        incomingGradeLevel === GradeLevel.GRADE_3 ||
        incomingGradeLevel === GradeLevel.GRADE_4 ||
        incomingGradeLevel === GradeLevel.GRADE_5 ||
        incomingGradeLevel === GradeLevel.GRADE_6
      ) {
        gradeLevel = GradeLevel.GRADE_6;
      } else if (
        incomingGradeLevel === GradeLevel.GRADE_7 ||
        incomingGradeLevel === GradeLevel.GRADE_8 ||
        incomingGradeLevel === GradeLevel.GRADE_9 ||
        incomingGradeLevel === GradeLevel.GRADE_10
      ) {
        gradeLevel = GradeLevel.GRADE_10;
      } else if (
        incomingGradeLevel === GradeLevel.GRADE_11 ||
        incomingGradeLevel === GradeLevel.GRADE_12
      ) {
        gradeLevel = GradeLevel.GRADE_12;
      }
    } else if (program === Program.HOMESCHOOL_COTTAGE) {
      if (
        accreditation === Accreditation.LOCAL &&
        incomingGradeLevel === GradeLevel.K2
      ) {
        gradeLevel = GradeLevel.K2;
      } else if (
        accreditation === Accreditation.FORM_ONE &&
        (incomingGradeLevel === GradeLevel.GRADE_1 ||
          incomingGradeLevel === GradeLevel.GRADE_2 ||
          incomingGradeLevel === GradeLevel.GRADE_3)
      ) {
        gradeLevel = GradeLevel.GRADE_3;
      } else if (
        accreditation === Accreditation.FORM_TWO &&
        (incomingGradeLevel === GradeLevel.GRADE_4 ||
          incomingGradeLevel === GradeLevel.GRADE_5 ||
          incomingGradeLevel === GradeLevel.GRADE_6)
      ) {
        gradeLevel = GradeLevel.GRADE_6;
      } else if (
        accreditation === Accreditation.FORM_THREE &&
        (incomingGradeLevel === GradeLevel.GRADE_7 ||
          incomingGradeLevel === GradeLevel.GRADE_8 ||
          incomingGradeLevel === GradeLevel.GRADE_9 ||
          incomingGradeLevel === GradeLevel.GRADE_10)
      ) {
        gradeLevel = GradeLevel.GRADE_10;
      }
    }

    return (
      fee.accreditation === accreditation &&
      fee.gradeLevel === gradeLevel &&
      fee.program === program &&
      fee.type === enrollmentType
    );
  });

  const applyDiscount = () => {
    setSubmittingCodeState(true);
    api('/api/enroll/discount', {
      body: { code: discountCode },
      method: 'POST',
    }).then((response) => {
      setSubmittingCodeState(false);
      if (response.errors) {
        setDiscount(null);
        Object.keys(response.errors).forEach((error) =>
          toast.error(response.errors[error].msg),
        );
      } else {
        setDiscount(response.data);
        toast.success('Discount successfully applied');
      }
    });
  };

  const handleSpecialChange = (e) => {
    setSpecialRadio(e.target.value);
    setSpecialNeeds(''); // Reset delivery address when option is changed
  };

  const goToStep = (step) => {
    validateNext && setStep(step);
    document.getElementById('scroller').scroll(0, 0);
  };

  const handlePictureUpload = (e, auto, studentId) => {
    const file = e.target?.files[0];

    if (file) {
      // 510MB
      if (file.size < 10485760) {
        const extension = file.name.split('.').pop();
        const storageRef = ref(
          storage,
          `files/${workspace.slug}/picture-${crypto
            .createHash('md5')
            .update(file.name)
            .digest('hex')
            .substring(0, 12)}-${format(
            new Date(),
            'yyyy.MM.dd.kk.mm.ss',
          )}.${extension}`,
        );
        const uploadTask = uploadBytesResumable(storageRef, file);

        uploadTask.on(
          'state_changed',
          (snapshot) => {
            const progress = Math.round(
              (snapshot.bytesTransferred / snapshot.totalBytes) * 100,
            );
            setPictureProgress(progress);
          },
          (error) => {
            toast.error(
              error?.message || error?.code || 'Failed to upload file',
            );
          },
          () => {
            getDownloadURL(uploadTask.snapshot.ref).then((downloadURL) => {
              if (!auto) {
                setPictureLink(downloadURL);
              } else {
                updateFile(studentId, 'image', downloadURL);
              }
            });
          },
        );
      }
    } else {
      toast.error('File too large. Size should not exceed 10 MB.');
    }
  };

  const handleBirthCertificateUpload = (e, auto, studentId) => {
    const file = e.target?.files[0];

    if (file) {
      if (file.size < 5242880) {
        const extension = file.name.split('.').pop();
        const storageRef = ref(
          storage,
          `files/${workspace.slug}/birth-${crypto
            .createHash('md5')
            .update(file.name)
            .digest('hex')
            .substring(0, 12)}-${format(
            new Date(),
            'yyyy.MM.dd.kk.mm.ss',
          )}.${extension}`,
        );
        const uploadTask = uploadBytesResumable(storageRef, file);

        uploadTask.on(
          'state_changed',
          (snapshot) => {
            const progress = Math.round(
              (snapshot.bytesTransferred / snapshot.totalBytes) * 100,
            );
            setBirthCertificateProgress(progress);
          },
          (error) => {
            toast.error(
              error?.message || error?.code || 'Failed to upload file',
            );
          },
          () => {
            getDownloadURL(uploadTask.snapshot.ref).then((downloadURL) => {
              if (studentId) {
                updateFile(studentId, 'birth', downloadURL);
              } else {
                setBirthCertificateLink(downloadURL);
              }
            });
          },
        );
      } else {
        toast.error('File too large. Size should not exceed 5 MB.');
      }
    }
  };

  const handleReportCardUpload = (e, auto, studentId) => {
    const file = e.target?.files[0];

    if (file) {
      // 10 MB
      if (file.size < 10485760) {
        const extension = file.name.split('.').pop();
        const storageRef = ref(
          storage,
          `files/${workspace.slug}/birth-${crypto
            .createHash('md5')
            .update(file.name)
            .digest('hex')
            .substring(0, 12)}-${format(
            new Date(),
            'yyyy.MM.dd.kk.mm.ss',
          )}.${extension}`,
        );
        const uploadTask = uploadBytesResumable(storageRef, file);

        uploadTask.on(
          'state_changed',
          (snapshot) => {
            const progress = Math.round(
              (snapshot.bytesTransferred / snapshot.totalBytes) * 100,
            );
            setReportCardProgress(progress);
          },
          (error) => {
            toast.error(
              error?.message || error?.code || 'Failed to upload file',
            );
          },
          () => {
            getDownloadURL(uploadTask.snapshot.ref).then((downloadURL) => {
              if (!auto) {
                setReportCardLink(downloadURL);
              } else {
                updateFile(studentId, 'card', downloadURL);
              }
            });
          },
        );
      }
    } else {
      toast.error('File too large. Size should not exceed 10 MB.');
    }
  };

  const handleGapYearUpload = (e, auto, studentId) => {
    const file = e.target?.files[0];

    if (file) {
      if (file.size < 10485760) {
        const extension = file.name.split('.').pop();
        const storageRef = ref(
          storage,
          `files/${workspace.slug}/gapYear-${crypto
            .createHash('md5')
            .update(file.name)
            .digest('hex')
            .substring(0, 12)}-${format(
            new Date(),
            'yyyy.MM.dd.kk.mm.ss',
          )}.${extension}`,
        );
        const uploadTask = uploadBytesResumable(storageRef, file);

        uploadTask.on(
          'state_changed',
          (snapshot) => {
            const progress = Math.round(
              (snapshot.bytesTransferred / snapshot.totalBytes) * 100,
            );
            setGapYearProgress(progress);
          },
          (error) => {
            toast.error(
              error?.message || error?.code || 'Failed to upload file',
            );
          },
          () => {
            getDownloadURL(uploadTask.snapshot.ref).then((downloadURL) => {
              if (!auto) {
                setGapYearAgreementLink(downloadURL);
              } else {
                updateFile(studentId, 'gapYear', downloadURL);
              }
            });
          },
        );
      } else {
        toast.error('File too large. Size should not exceed 10 MB.');
      }
    }
  };

  const handleLrnFormUpload = (e, auto, studentId) => {
    const file = e.target?.files[0];

    if (file) {
      if (file.size < 10485760) {
        const extension = file.name.split('.').pop();
        const storageRef = ref(
          storage,
          `files/${workspace.slug}/lrnForm-${crypto
            .createHash('md5')
            .update(file.name)
            .digest('hex')
            .substring(0, 12)}-${format(
            new Date(),
            'yyyy.MM.dd.kk.mm.ss',
          )}.${extension}`,
        );
        const uploadTask = uploadBytesResumable(storageRef, file);

        uploadTask.on(
          'state_changed',
          (snapshot) => {
            const progress = Math.round(
              (snapshot.bytesTransferred / snapshot.totalBytes) * 100,
            );
            setLrnFormProgress(progress);
          },
          (error) => {
            toast.error(
              error?.message || error?.code || 'Failed to upload file',
            );
          },
          () => {
            getDownloadURL(uploadTask.snapshot.ref).then((downloadURL) => {
              if (!auto) {
                setLrnProvisionFormLink(downloadURL);
              } else {
                updateFile(studentId, 'lrnForm', downloadURL);
              }
            });
          },
        );
      } else {
        toast.error('File too large. Size should not exceed 10 MB.');
      }
    }
  };

  const handleIdPictureUpload = (e, auto, studentId) => {
    const file = e.target?.files[0];

    if (file) {
      // 10 MB
      if (file.size < 10485760) {
        const extension = file.name.split('.').pop();
        const storageRef = ref(
          storage,
          `files/${workspace.slug}/id-picture-${crypto
            .createHash('md5')
            .update(file.name)
            .digest('hex')
            .substring(0, 12)}-${format(
            new Date(),
            'yyyy.MM.dd.kk.mm.ss',
          )}.${extension}`,
        );
        const uploadTask = uploadBytesResumable(storageRef, file);

        uploadTask.on(
          'state_changed',
          (snapshot) => {
            const progress = Math.round(
              (snapshot.bytesTransferred / snapshot.totalBytes) * 100,
            );
            setIdPictureProgress(progress);
          },
          (error) => {
            toast.error(
              error?.message || error?.code || 'Failed to upload file',
            );
          },
          () => {
            getDownloadURL(uploadTask.snapshot.ref).then((downloadURL) => {
              if (!auto) {
                setIdPictureLink(downloadURL);
              } else {
                updateFile(studentId, 'idPicture', downloadURL);
              }
            });
          },
        );
      }
    } else {
      toast.error('File too large. Size should not exceed 10 MB.');
    }
  };

  const handleIdPictureFrontUpload = (e, auto, studentId) => {
    const file = e.target?.files[0];

    if (file) {
      // 10 MB
      if (file.size < 10485760) {
        const extension = file.name.split('.').pop();
        const storageRef = ref(
          storage,
          `files/${workspace.slug}/id-picture-front-${crypto
            .createHash('md5')
            .update(file.name)
            .digest('hex')
            .substring(0, 12)}-${format(
            new Date(),
            'yyyy.MM.dd.kk.mm.ss',
          )}.${extension}`,
        );
        const uploadTask = uploadBytesResumable(storageRef, file);

        uploadTask.on(
          'state_changed',
          (snapshot) => {
            const progress = Math.round(
              (snapshot.bytesTransferred / snapshot.totalBytes) * 100,
            );
            setIdPictureFrontProgress(progress);
          },
          (error) => {
            toast.error(
              error?.message || error?.code || 'Failed to upload file',
            );
          },
          () => {
            getDownloadURL(uploadTask.snapshot.ref).then((downloadURL) => {
              if (!auto) {
                setIdPictureFrontLink(downloadURL);
              } else {
                updateFile(studentId, 'idPictureFront', downloadURL);
              }
            });
          },
        );
      }
    } else {
      toast.error('File too large. Size should not exceed 10 MB.');
    }
  };

  const handleIdPictureBackUpload = (e, auto, studentId) => {
    const file = e.target?.files[0];

    if (file) {
      // 10 MB
      if (file.size < 10485760) {
        const extension = file.name.split('.').pop();
        const storageRef = ref(
          storage,
          `files/${workspace.slug}/id-picture-back-${crypto
            .createHash('md5')
            .update(file.name)
            .digest('hex')
            .substring(0, 12)}-${format(
            new Date(),
            'yyyy.MM.dd.kk.mm.ss',
          )}.${extension}`,
        );
        const uploadTask = uploadBytesResumable(storageRef, file);

        uploadTask.on(
          'state_changed',
          (snapshot) => {
            const progress = Math.round(
              (snapshot.bytesTransferred / snapshot.totalBytes) * 100,
            );
            setIdPictureBackProgress(progress);
          },
          (error) => {
            toast.error(
              error?.message || error?.code || 'Failed to upload file',
            );
          },
          () => {
            getDownloadURL(uploadTask.snapshot.ref).then((downloadURL) => {
              if (!auto) {
                setIdPictureBackLink(downloadURL);
              } else {
                updateFile(studentId, 'idPictureBack', downloadURL);
              }
            });
          },
        );
      }
    } else {
      toast.error('File too large. Size should not exceed 10 MB.');
    }
  };

  const dataURLToBlob = (dataURL) => {
    const arr = dataURL.split(',');
    const mime = arr[0].match(/:(.*?);/)[1];
    const bstr = Buffer.from(arr[1], 'base64');
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
      u8arr[n] = bstr[n];
    }
    return new Blob([u8arr], { type: mime });
  };

  const uploadSignature = (dataUrl, filePrefix, onProgress, onComplete) => {
    const blob = dataURLToBlob(dataUrl);
    const extension = 'png';
    const fileName = `${filePrefix}-${crypto
      .createHash('md5')
      .update(dataUrl)
      .digest('hex')
      .substring(0, 12)}-${format(
      new Date(),
      'yyyy.MM.dd.kk.mm.ss',
    )}.${extension}`;

    const storageRef = ref(storage, fileName);
    const uploadTask = uploadBytesResumable(storageRef, blob);

    uploadTask.on(
      'state_changed',
      (snapshot) => {
        const progress = Math.round(
          (snapshot.bytesTransferred / snapshot.totalBytes) * 100,
        );
        onProgress(progress);
      },
      (error) => {
        toast.error(error.message);
      },
      () => {
        getDownloadURL(uploadTask.snapshot.ref).then((downloadURL) => {
          onComplete(downloadURL);
        });
      },
    );
  };

  const saveSignature = () => {
    const dataUrl = sigCanvas.current.getTrimmedCanvas().toDataURL('image/png');
    uploadSignature(
      dataUrl,
      'signature',
      setSignatureProgress,
      setSignatureLink,
    );
  };

  const clearEnrollmentSignature = () => {
    enrollmentSigCanvas.current.clear();
  };

  const saveEnrollmentSignature = () => {
    const dataUrl = enrollmentSigCanvas.current
      .getTrimmedCanvas()
      .toDataURL('image/png');
    uploadSignature(
      dataUrl,
      'enrollment-agreement-signature',
      setEnrollmentSignatureProgress,
      (downloadURL) => {
        setEnrollmentAgreementSignatureLink(downloadURL);
        setEnrollmentAgreementSignatureDate(new Date());
      },
    );
  };

  const next = () => {
    if (step < steps.length - 1) {
      setStep(step + 1);
      document.getElementById('scroller').scroll(0, 0);
    } else {
      toggleReview();
    }
  };

  const previous = () => {
    setStep(step - 1);
    document.getElementById('scroller').scroll(0, 0);
  };

  const submit = () => {
    setSubmittingState(true);
    api('/api/enroll', {
      body: {
        firstName,
        middleName,
        lastName,
        gender,
        religion,
        reason,
        enrollmentType,
        incomingGradeLevel,
        schoolYear,
        formerSchoolName,
        formerSchoolAddress,
        program,
        cottageType,
        cottageSlotId,
        accreditation,
        payment,
        birthDate,
        pictureLink,
        birthCertificateLink,
        reportCardLink,
        previousSchoolType: previousSchoolType || null,
        gapYearAgreementLink,
        lrnProvisionFormLink,
        paymentMethod,
        slug: workspace.slug,
        primaryGuardianName,
        primaryGuardianOccupation,
        primaryGuardianType,
        primaryGuardianProfile,
        secondaryGuardianName,
        secondaryGuardianOccupation,
        secondaryGuardianType,
        secondaryGuardianProfile,
        mobileNumber,
        telephoneNumber,
        anotherEmail,
        address1,
        address2,
        isInternationalAddress,
        studentInternationalAddress:
          isInternationalAddress === true
            ? `${internationalAddressCountry.trim()}${internationalAddressFull.trim()}` ||
              null
            : null,
        discountCode,
        primaryTeacherName,
        primaryTeacherAge,
        primaryTeacherRelationship,
        primaryTeacherEducation,
        primaryTeacherProfile,
        monthIndex,
        signatureLink,
        specialRadio,
        specialNeeds,
        formerRegistrar,
        formerRegistrarEmail,
        formerRegistrarNumber,
        mediaConsent,
        enrollmentAgreementSignature: enrollmentAgreementSignatureLink,
        enrollmentAgreementSignatureDate:
          enrollmentAgreementSignatureDate?.toISOString() || null,
        idPictureFrontLink,
        idPictureBackLink,
      },
      method: 'POST',
    })
      .then((response) => {
        setSubmittingState(false);

        if (response.errors) {
          Object.keys(response.errors).forEach((error) =>
            toast.error(response.errors[error].msg),
          );
        } else {
          // Don't automatically open DragonPay

          setPaymentLink(response.data.schoolFee.url);
          setPaymentAmount(response.data.schoolFee.amount || 0);
          setTransactionId(response.data.schoolFee.transactionId);

          setViewFees(true);
          toast.success('Student information successfully submitted!');
        }
      })
      .catch(() => {
        setSubmittingState(false);
      });
  };

  const toggleReview = () => setReviewVisibility(!review);

  const goToDashboard = async () => {
    setReviewVisibility(false);

    await Promise.all([
      mutate('/api/workspaces'),
      workspace?.slug
        ? mutate(`/api/workspace/${workspace.slug}`)
        : Promise.resolve(),
    ]);

    window.location.assign('/account');
  };

  const updateFile = (studentId, type, url) => {
    api('/api/students/files', {
      body: {
        studentId,
        type,
        url,
      },
      method: 'PUT',
    }).then((response) => {
      if (response.errors) {
        Object.keys(response.errors).forEach((error) =>
          toast.error(response.errors[error].msg),
        );
      } else {
        switch (type) {
          case 'image': {
            setPictureLink(url);
            break;
          }
          case 'birth': {
            setBirthCertificateLink(url);
            break;
          }
          case 'card': {
            setReportCardLink(url);
            break;
          }
          case 'gapYear': {
            setGapYearAgreementLink(url);
            break;
          }
          case 'lrnForm': {
            setLrnProvisionFormLink(url);
            break;
          }
          case 'idPicture': {
            setIdPictureLink(url);
            break;
          }
          case 'idPictureFront': {
            setIdPictureFrontLink(url);
            break;
          }
          case 'idPictureBack': {
            setIdPictureBackLink(url);
            break;
          }
        }

        toast.success('File uploaded successfully!');
      }
    });
  };

  //Get month index for calculations of monthly payments
  const [monthIndex, setMonthIndex] = useState(null);
  const [monthlyPayment, setMonthlyPayment] = useState(0);
  useEffect(() => {
    setMonthIndex(getMonthIndexForSchoolYear(schoolYear, new Date()));
  }, [schoolYear]);

  useEffect(() => {
    if (accreditation !== null) {
      const programFeeByAccreditation = programFee?.tuitionFees.find(
        (tuition) => tuition.type === accreditation,
      );
      setMonthlyPayment(
        calculateMonthlyPayment(monthIndex, programFeeByAccreditation),
      );
    }
  }, [accreditation, programFee, monthIndex, calculateMonthlyPayment]);

  const localAccreditationClosed = isLocalAccreditationClosed(
    incomingGradeLevel,
    userEmail,
  );
  const dualAccreditationClosed = isDualAccreditationClosed(incomingGradeLevel);

  useEffect(() => {
    if (
      (accreditation === Accreditation.LOCAL && localAccreditationClosed) ||
      (accreditation === Accreditation.DUAL && dualAccreditationClosed)
    ) {
      setAccreditation(null);
    }
  }, [accreditation, localAccreditationClosed, dualAccreditationClosed]);

  const handleAccreditationChange = (e) => {
    const selectedAccreditation = e.target.value;
    if (
      (selectedAccreditation === Accreditation.LOCAL &&
        localAccreditationClosed) ||
      (selectedAccreditation === Accreditation.DUAL && dualAccreditationClosed)
    ) {
      setAccreditation(null);
      return;
    }

    if (selectedAccreditation) {
      setAccreditation(selectedAccreditation);
    } else {
      setAccreditation(null);
    }
  };

  const renderTab = () => {
    const tabs = [
      renderPersonalInformation,
      renderCurriculum,
      renderSchoolFees,
    ];
    return tabs[step]();
  };

  const renderPersonalInformation = () => {
    return (
      <>
        <div className="flex flex-col p-5 space-y-3 overflow-auto">
          <div className="flex flex-col">
            <label className="text-lg font-bold" htmlFor="txtMother">
              Full Name <span className="ml-1 text-red-600">*</span>
            </label>
            <div className="flex flex-col space-x-0 space-y-5 md:flex-row md:space-x-5 md:space-y-0">
              <input
                className={`px-3 py-2 rounded md:w-1/3 ${
                  firstName.length <= 0 ? 'border-red-500 border-2' : 'border'
                }`}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="Given Name"
                value={firstName}
              />
              <input
                className={`px-3 py-2 rounded md:w-1/3 ${
                  middleName.length <= 0 ? 'border-red-500 border-2' : 'border'
                }`}
                onChange={(e) => setMiddleName(e.target.value)}
                placeholder="Middle Name"
                value={middleName}
              />
              <input
                className={`px-3 py-2 rounded md:w-1/3 ${
                  lastName.length <= 0 ? 'border-red-500 border-2' : 'border'
                }`}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Last Name"
                value={lastName}
              />
            </div>
          </div>
          <div className="flex flex-row space-x-5">
            <div className="flex flex-col">
              <label className="text-lg font-bold" htmlFor="txtMother">
                Birthday <span className="ml-1 text-red-600">*</span>
              </label>
              <div
                className={`relative flex flex-row rounded ${
                  !birthDate ? 'border-red-500 border-2' : 'border'
                }`}
              >
                <DatePicker
                  selected={birthDate}
                  onChange={(date) => setBirthDate(date)}
                  selectsStart
                  startDate={birthDate}
                  nextMonthButtonLabel=">"
                  previousMonthButtonLabel="<"
                  popperClassName="react-datepicker-left"
                />
              </div>
            </div>
            <div className="flex flex-col w-full md:w-1/3">
              <label className="text-lg font-bold" htmlFor="txtMother">
                Age
              </label>
              <div className="relative flex flex-row space-x-5">
                <input
                  className="w-full px-3 py-2 border rounded"
                  disabled
                  value={`${age} years old`}
                />
              </div>
            </div>
          </div>
          <div className="flex flex-col space-x-0 space-y-5 md:flex-row md:space-x-5 md:space-y-0">
            <div className="flex flex-col w-full md:w-1/2">
              <label className="text-lg font-bold" htmlFor="txtMother">
                Gender <span className="ml-1 text-red-600">*</span>
              </label>
              <div className="flex flex-row">
                <div className="relative inline-block w-full border rounded">
                  <select
                    className="w-full px-3 py-2 capitalize rounded appearance-none"
                    onChange={(e) => setGender(e.target.value)}
                    value={gender}
                  >
                    {Object.keys(Gender).map((entry, index) => (
                      <option key={index} value={entry}>
                        {entry.toLowerCase()}
                      </option>
                    ))}
                  </select>
                  <div className="absolute inset-y-0 right-0 flex items-center px-2 pointer-events-none">
                    <ChevronDownIcon className="w-5 h-5" />
                  </div>
                </div>
              </div>
            </div>
            <div className="flex flex-col w-full md:w-1/2">
              <label className="text-lg font-bold" htmlFor="txtMother">
                Religion <span className="ml-1 text-red-600">*</span>
              </label>
              <div className="relative inline-block w-full border rounded">
                <select
                  className="w-full px-3 py-2 capitalize rounded appearance-none"
                  onChange={(e) => setReligion(e.target.value)}
                  value={religion}
                >
                  {Object.keys(Religion).map((entry, index) => (
                    <option key={index} value={entry}>
                      {RELIGION[entry]}
                    </option>
                  ))}
                </select>
                <div className="absolute inset-y-0 right-0 flex items-center px-2 pointer-events-none">
                  <ChevronDownIcon className="w-5 h-5" />
                </div>
              </div>
            </div>
          </div>
          <div className="flex flex-col">
            <label className="text-lg font-bold" htmlFor="txtMother">
              Reason for Homeschooling
              <span className="ml-1 text-red-600">*</span>
            </label>
            <div className="relative flex flex-row space-x-5">
              <textarea
                className={`w-full px-3 py-2 rounded ${
                  !reason ? 'border-red-500 border-2' : 'border'
                }`}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Why did you choose to homeschool your child?"
                rows={5}
                value={reason}
              ></textarea>
            </div>
          </div>
          <div className="flex flex-col">
            <label htmlFor="deliveryOption" className="text-lg font-bold">
              Does the child have special needs?{' '}
              <span className="ml-1 text-red-600">*</span>
            </label>

            <div
              className={`relative inline-flex flex-row space-x-5 rounded px-3 py-2 md:w-1/4 ${
                !specialRadio ? 'border-red-500 border-2' : ''
              }`}
            >
              <label>
                <input
                  type="radio"
                  name="deliveryOption"
                  value="NO"
                  checked={specialRadio === 'NO'}
                  onChange={handleSpecialChange}
                />
                NO
              </label>
              <label>
                <input
                  type="radio"
                  name="deliveryOption"
                  value="YES"
                  checked={specialRadio === 'YES'}
                  onChange={handleSpecialChange}
                />
                YES
              </label>
            </div>
          </div>
          {specialRadio === 'YES' && (
            <div className="flex flex-col">
              <label className="text-lg font-bold" htmlFor="txtMother">
                Please Specify <span className="ml-1 text-red-600">*</span>
              </label>
              <div className="flex flex-col space-x-0 space-y-5 md:flex-row md:space-x-5 md:space-y-0">
                <input
                  className={`px-3 py-2 rounded md:w-1/2 ${
                    specialNeeds.length <= 0
                      ? 'border-red-500 border-2'
                      : 'border'
                  }`}
                  onChange={(e) => setSpecialNeeds(e.target.value)}
                  placeholder=""
                  value={specialNeeds}
                />
              </div>
            </div>
          )}

          <hr className="border border-dashed" />
          <div className="flex flex-col">
            <label className="text-lg font-bold" htmlFor="txtMother">
              Complete Address <span className="ml-1 text-red-600">*</span>
            </label>
            <div className="flex flex-col space-y-3 mt-3">
              <select
                className={`px-3 py-2 rounded md:w-3/4 ${
                  !selectedProvince ? 'border-red-500 border-2' : 'border'
                }`}
                value={selectedProvince}
                onChange={handleProvinceChange}
              >
                <option value="">Select Province</option>
                {phil.provinces.map((phil) => (
                  <option key={phil.prov_code} value={phil.prov_code}>
                    {phil.name}
                  </option>
                ))}
              </select>
              {!isCity ? (
                <select
                  className={`px-3 py-2 rounded md:w-3/4 ${
                    !selectedCity ? 'border-red-500 border-2' : 'border'
                  }`}
                  value={selectedCity}
                  onChange={handleCityChange}
                  disabled={!selectedProvince}
                >
                  <option value="">Select City/Municipality</option>
                  {cities.map((city) => (
                    <option key={city.mun_code} value={city.mun_code}>
                      {city.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  className={`px-3 py-2 rounded md:w-3/4 ${
                    !selectedCity ? 'border-red-500 border-2' : 'border'
                  }`}
                  placeholder="City"
                  onChange={handleCityChangeInput}
                  value={selectedCity}
                />
              )}
              <div>
                <Button
                  onClick={handleIsCity}
                  className="w-1/4 rounded-r text-white bg-gray-500 hover:bg-gray-400"
                >
                  {isCity ? 'Select City' : 'Input City Manually'}
                </Button>
              </div>
              {!isBarangay ? (
                <select
                  className={`px-3 py-2 rounded md:w-3/4 ${
                    !selectedBarangay ? 'border-red-500 border-2' : 'border'
                  }`}
                  value={selectedBarangay}
                  onChange={handleBarangayChange}
                  disabled={!selectedCity}
                >
                  <option value="">Select Barangay</option>
                  {barangays.map((barangay, index) => (
                    <option key={index} value={barangay.name}>
                      {barangay.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  className={`px-3 py-2 rounded md:w-3/4 ${
                    !selectedBarangay ? 'border-red-500 border-2' : 'border'
                  }`}
                  placeholder="Barangay"
                  onChange={handleBarangayChangeInput}
                  value={selectedBarangay}
                />
              )}
              <div>
                <Button
                  onClick={handleIsBarangay}
                  className="w-1/4 rounded-r text-white bg-gray-500 hover:bg-gray-400"
                >
                  {isBarangay ? 'Select Barangay' : 'Input Barangay Manually'}
                </Button>
              </div>
            </div>
          </div>
          <div className="flex flex-col">
            <div className="flex flex-row space-x-5">
              <input
                className={`px-3 py-2 rounded md:w-3/4 ${
                  !address1 ? 'border-red-500 border-2' : 'border'
                }`}
                placeholder="House No. St. Name, Village/Subdivision"
                onChange={handleAddress1}
                value={address1}
              />
              <input
                className={`px-3 py-2 rounded md:w-1/4 ${
                  !zipCode ? 'border-red-500 border-2' : 'border'
                }`}
                placeholder="ZIP Code"
                onChange={handleZipCodeChange}
                value={zipCode}
              />
            </div>
          </div>
          <div className="flex flex-col">
            <label className="text-lg font-bold" htmlFor="isInternationalAddress">
              Is the student currently residing abroad?{' '}
              <span className="ml-1 text-red-600">*</span>
            </label>
            <div
              className={`relative flex flex-row space-x-5 rounded px-3 py-2 md:w-40 ${
                isInternationalAddress === null ? 'border-red-500 border-2' : ''
              }`}
            >
              <label>
                <input
                  type="radio"
                  name="isInternationalAddress"
                  value="true"
                  checked={isInternationalAddress === true}
                  onChange={handleInternationalAddressToggle}
                />
                Yes
              </label>
              <label>
                <input
                  type="radio"
                  name="isInternationalAddress"
                  value="false"
                  checked={isInternationalAddress === false}
                  onChange={handleInternationalAddressToggle}
                />
                No
              </label>
            </div>
          </div>
          {isInternationalAddress === true && (
            <div className="flex flex-col space-y-5">
              <div className="flex flex-col">
                <label className="text-lg font-bold" htmlFor="internationalAddressCountry">
                  Country of Residence{' '}
                  <span className="ml-1 text-red-600">*</span>
                </label>
                <input
                  id="internationalAddressCountry"
                  className={`px-3 py-2 rounded md:w-3/4 ${
                    internationalAddressCountry.trim().length <= 0
                      ? 'border-red-500 border-2'
                      : 'border'
                  }`}
                  placeholder="Country of Residence"
                  onChange={handleInternationalAddressCountry}
                  value={internationalAddressCountry}
                />
              </div>
              <div className="flex flex-col">
                <label className="text-lg font-bold" htmlFor="internationalAddressFull">
                  Complete foreign address{' '}
                  <span className="ml-1 text-red-600">*</span>
                </label>
                <input
                  id="internationalAddressFull"
                  className={`px-3 py-2 rounded md:w-3/4 ${
                    internationalAddressFull.trim().length <= 0
                      ? 'border-red-500 border-2'
                      : 'border'
                  }`}
                  placeholder="Complete foreign address"
                  onChange={handleInternationalAddressFull}
                  value={internationalAddressFull}
                />
              </div>
            </div>
          )}
        </div>
        <Card.Body title="Files and Documents">{renderFileUpload()}</Card.Body>
        <Card.Body title="Educational Background">
          {renderEducationalBackground()}
        </Card.Body>
        <Card.Body title="Guardian Information">
          {renderGuardianInformation()}
        </Card.Body>
        <Card.Body title="Student's Teacher Information">
          {renderTeacherInformation()}
        </Card.Body>
      </>
    );
  };

  const renderFileUpload = () => {
    return (
      <div className="flex flex-col p-5 space-y-5 overflow-auto">
        {(!firstName || !middleName || !lastName) && (
          <div className="px-3 py-3 text-sm border-2 rounded text-amber-500 border-amber-600 bg-amber-50">
            <p>
              Please provide the student information first before uploading any
              documents
            </p>
          </div>
        )}

        <div className="space-y-2">
          <label className="text-lg font-bold">
            1. Select the Student&apos;s Previous School Type{' '}
            <span className="ml-1 text-red-600">*</span>
          </label>
          <p className="text-sm text-gray-600">
            Please choose the appropriate option based on the student&apos;s
            previous educational background:
          </p>
          <div
            className={`relative inline-block w-full rounded ${
              !previousSchoolType ? 'border-red-500 border-2' : 'border'
            }`}
          >
            <select
              className="w-full px-3 py-2 rounded appearance-none"
              onChange={(e) => setPreviousSchoolType(e.target.value)}
              value={previousSchoolType}
            >
              <option value="">Select previous school type</option>
              <option value={PreviousSchoolType.INTERNATIONAL}>
                {PREVIOUS_SCHOOL_TYPE[PreviousSchoolType.INTERNATIONAL]}
              </option>
              <option value={PreviousSchoolType.LOCAL}>
                {PREVIOUS_SCHOOL_TYPE[PreviousSchoolType.LOCAL]}
              </option>
            </select>
            <div className="absolute inset-y-0 right-0 flex items-center px-2 pointer-events-none">
              <ChevronDownIcon className="w-5 h-5" />
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-lg font-bold">2. Required Documents</label>
          <p className="text-sm text-gray-600">
            Optional: You can upload these files at a later time. Accepted file
            formats are <strong>PDF</strong>, <strong>PNG</strong>,{' '}
            <strong>JPEG/JPG</strong>, and <strong>GIF</strong> with a maximum
            file size of <strong className="text-red-600">10 MB</strong>.
          </p>
        </div>

        <table className="table border border-collapse">
          <tbody>
            <tr>
              <td className="w-1/2 px-3 py-2 border">
                <h3 className="text-xl font-medium">ID Picture</h3>
                <p className="text-sm text-gray-400">
                  Digital copy of the child&apos;s latest photo with{' '}
                  <strong>WHITE</strong> background
                </p>
              </td>
              <td className="w-1/4 px-3 py-2 border">
                <input
                  className="text-xs cursor-pointer"
                  accept=".jpeg,.jpg,.png"
                  disabled={!firstName || !middleName || !lastName}
                  onChange={handlePictureUpload}
                  type="file"
                />
                <div className="w-full mt-2 rounded-full shadow bg-grey-light">
                  <div
                    className="py-0.5 text-xs leading-none text-center rounded-full bg-secondary-500"
                    style={{ width: `${pictureProgress}%` }}
                  >
                    <span className="px-3">{pictureProgress}%</span>
                  </div>
                </div>
              </td>
              <td className="w-1/4 px-3 py-2 border">
                <div className="flex flex-col items-center justify-center space-y-3">
                  {pictureLink ? (
                    <div className="flex flex-col space-y-2">
                      <Link href={pictureLink}>
                        <a
                          className="text-sm text-blue-600 underline"
                          target="_blank"
                        >
                          Preview Image
                        </a>
                      </Link>
                      <a
                        className="text-sm text-green-600 underline"
                        download
                        href={pictureLink}
                      >
                        Download Image
                      </a>
                    </div>
                  ) : (
                    <p>No file selected</p>
                  )}
                </div>
              </td>
            </tr>
            <tr>
              <td
                className={`w-1/2 px-3 py-2 ${
                  !birthCertificateLink ? 'border-red-500 border-2' : 'border'
                }`}
              >
                <h3 className="text-xl font-medium">Birth Certificate</h3>
                <p className="text-sm text-gray-400">
                  Upload a clear copy of the student&apos;s PSA or Birth
                  Certificate.
                </p>
              </td>
              <td className="w-1/4 px-3 py-2 border">
                <input
                  className="text-xs cursor-pointer"
                  accept=".gif,.jpeg,.jpg,.png,.pdf"
                  disabled={!firstName || !middleName || !lastName}
                  onChange={handleBirthCertificateUpload}
                  type="file"
                />
                <div className="w-full mt-2 rounded-full shadow bg-grey-light">
                  <div
                    className="py-0.5 text-xs leading-none text-center rounded-full bg-secondary-500"
                    style={{ width: `${birthCertificateProgress}%` }}
                  >
                    <span className="px-3">{birthCertificateProgress}%</span>
                  </div>
                </div>
              </td>
              <td className="w-1/4 px-3 py-2 border">
                <div className="flex flex-col items-center justify-center">
                  {birthCertificateLink ? (
                    <Link href={birthCertificateLink}>
                      <a
                        className="text-sm text-blue-600 underline"
                        target="_blank"
                      >
                        Preview Document
                      </a>
                    </Link>
                  ) : (
                    <p>No file selected</p>
                  )}
                </div>
              </td>
            </tr>
            <tr>
              <td className="w-1/2 px-3 py-2 border">
                <h3 className="text-xl font-medium">
                  School Card (Report Card)
                </h3>
                <p className="text-sm text-gray-400">
                  Upload the student&apos;s latest School Card (Report Card).
                </p>
              </td>
              <td className="w-1/4 px-3 py-2 border">
                <input
                  className="text-xs cursor-pointer"
                  accept=".gif,.jpeg,.jpg,.png,.pdf"
                  disabled={
                    !firstName ||
                    !middleName ||
                    !lastName ||
                    enrollmentType === Enrollment.CONTINUING
                  }
                  onChange={handleReportCardUpload}
                  type="file"
                />
                <div className="w-full mt-2 rounded-full shadow bg-grey-light">
                  <div
                    className="py-0.5 text-xs leading-none text-center rounded-full bg-secondary-500"
                    style={{ width: `${reportCardProgress}%` }}
                  >
                    <span className="px-3">{reportCardProgress}%</span>
                  </div>
                </div>
              </td>
              <td className="w-1/4 px-3 py-2 border">
                <div className="flex flex-col items-center justify-center">
                  {reportCardLink ? (
                    <Link href={reportCardLink}>
                      <a
                        className="text-sm text-blue-600 underline"
                        target="_blank"
                      >
                        Preview Document
                      </a>
                    </Link>
                  ) : (
                    <p>No file selected</p>
                  )}
                </div>
              </td>
            </tr>
          </tbody>
        </table>

        <div className="border rounded">
          <button
            type="button"
            className="flex items-center justify-between w-full px-4 py-3 text-left"
            onClick={() => setGapYearExpanded(!gapYearExpanded)}
          >
            <span className="text-lg font-bold">Gap Year Enrollment</span>
            <ChevronDownIcon
              className={`w-5 h-5 transition-transform ${
                gapYearExpanded ? 'rotate-180' : ''
              }`}
            />
          </button>
          {gapYearExpanded && (
            <div className="px-4 pb-4 space-y-3 border-t">
              <p className="pt-3 text-sm text-gray-600">
                If you are enrolling under the Gap Year Program, please:
              </p>
              <ol className="pl-5 text-sm text-gray-600 list-decimal space-y-1">
                <li>Download and complete the Gap Year Agreement Form.</li>
                <li>Upload the accomplished form.</li>
              </ol>
              <a
                className="inline-block text-sm text-blue-600 underline"
                href="/files/Gap Year Aggreement New SY 2026-2027.pdf"
                target="_blank"
                rel="noreferrer"
              >
                Gap Year Agreement Form
              </a>
              <table className="w-full table border border-collapse">
                <tbody>
                  <tr>
                    <td className="w-1/2 px-3 py-2 border">
                      <h3 className="text-base font-medium">
                        Gap Year Agreement Form
                      </h3>
                      <p className="text-sm text-gray-400">
                        Upload the accomplished Gap Year Agreement Form.
                      </p>
                    </td>
                    <td className="w-1/4 px-3 py-2 border">
                      <input
                        className="text-xs cursor-pointer"
                        accept=".gif,.jpeg,.jpg,.png,.pdf"
                        disabled={!firstName || !middleName || !lastName}
                        onChange={handleGapYearUpload}
                        type="file"
                      />
                      <div className="w-full mt-2 rounded-full shadow bg-grey-light">
                        <div
                          className="py-0.5 text-xs leading-none text-center rounded-full bg-secondary-500"
                          style={{ width: `${gapYearProgress}%` }}
                        >
                          <span className="px-3">{gapYearProgress}%</span>
                        </div>
                      </div>
                    </td>
                    <td className="w-1/4 px-3 py-2 border">
                      <div className="flex flex-col items-center justify-center">
                        {gapYearAgreementLink ? (
                          <Link href={gapYearAgreementLink}>
                            <a
                              className="text-sm text-blue-600 underline"
                              target="_blank"
                            >
                              Preview Document
                            </a>
                          </Link>
                        ) : (
                          <p>No file selected</p>
                        )}
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="border rounded">
          <button
            type="button"
            className="flex items-center justify-between w-full px-4 py-3 text-left"
            onClick={() => setLrnExpanded(!lrnExpanded)}
          >
            <span className="text-lg font-bold">
              Student Without a Learner Reference Number (LRN)
            </span>
            <ChevronDownIcon
              className={`w-5 h-5 transition-transform ${
                lrnExpanded ? 'rotate-180' : ''
              }`}
            />
          </button>
          {lrnExpanded && (
            <div className="px-4 pb-4 space-y-3 border-t">
              <p className="pt-3 text-sm text-gray-600">
                For Grade 1 and above:
                <br />
                If the student is enrolling for the first time in a
                DepEd-recognized school, does not have an LRN, and will enroll
                under Local or Dual Accreditation, please complete the required
                LRN Agreement Form.
              </p>
              <a
                className="inline-block text-sm text-blue-600 underline"
                href="https://drive.google.com/file/d/1F7K-caL87uD_f5xBfzzSPe-XExeEJHEj/view?usp=sharing"
                target="_blank"
                rel="noreferrer"
              >
                Download LRN Agreement Form
              </a>
              <p className="text-sm text-gray-600">
                After accomplishing the form, upload it below.
              </p>
              <table className="w-full table border border-collapse">
                <tbody>
                  <tr>
                    <td className="w-1/2 px-3 py-2 border">
                      <h3 className="text-base font-medium">
                        LRN Provision Form
                      </h3>
                      <p className="text-sm text-gray-400">
                        Upload the accomplished LRN agreement form.
                      </p>
                    </td>
                    <td className="w-1/4 px-3 py-2 border">
                      <input
                        className="text-xs cursor-pointer"
                        accept=".gif,.jpeg,.jpg,.png,.pdf"
                        disabled={!firstName || !middleName || !lastName}
                        onChange={handleLrnFormUpload}
                        type="file"
                      />
                      <div className="w-full mt-2 rounded-full shadow bg-grey-light">
                        <div
                          className="py-0.5 text-xs leading-none text-center rounded-full bg-secondary-500"
                          style={{ width: `${lrnFormProgress}%` }}
                        >
                          <span className="px-3">{lrnFormProgress}%</span>
                        </div>
                      </div>
                    </td>
                    <td className="w-1/4 px-3 py-2 border">
                      <div className="flex flex-col items-center justify-center">
                        {lrnProvisionFormLink ? (
                          <Link href={lrnProvisionFormLink}>
                            <a
                              className="text-sm text-blue-600 underline"
                              target="_blank"
                            >
                              Preview Document
                            </a>
                          </Link>
                        ) : (
                          <p>No file selected</p>
                        )}
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="px-3 py-3 text-sm border rounded bg-gray-50 border-gray-200 space-y-2">
          <p>
            Your enrollment application will be reviewed once all required
            documents have been submitted.
          </p>
          <p>
            <strong>Important Reminder:</strong> Please ensure that all uploaded
            documents are clear, complete, and readable. Incomplete or incorrect
            submissions may delay the processing of your enrollment.
          </p>
        </div>
      </div>
    );
  };

  const renderEducationalBackground = () => {
    return (
      <div className="flex flex-col p-5 space-y-5 overflow-auto">
        <label className="text-lg font-bold" htmlFor="txtMother">
          Enrolling as a <span className="ml-1 text-red-600">*</span>
        </label>
        <div className="flex flex-row">
          <div
            className={`relative inline-block w-full rounded ${
              !enrollmentType ? 'border-red-500 border-2' : 'border'
            }`}
          >
            <select
              className="w-full px-3 py-2 capitalize rounded appearance-none"
              onChange={(e) => setEnrollmentType(e.target.value)}
              value={enrollmentType}
            >
              {Object.keys(ENROLLMENT_TYPE).map((entry, index) => (
                <option key={index} value={entry}>
                  {ENROLLMENT_TYPE[entry].toLowerCase()}
                </option>
              ))}
            </select>
            <div className="absolute inset-y-0 right-0 flex items-center px-2 pointer-events-none">
              <ChevronDownIcon className="w-5 h-5" />
            </div>
          </div>
        </div>
        {/* <div className="flex flex-col space-x-0 space-y-5 md:flex-row md:space-x-5 md:space-y-0">
          <div
            className={`relative flex flex-col items-center justify-center w-full p-5 md:w-1/2 border-2 border-primary-200 ${
              enrollmentType === Enrollment.NEW
                ? 'border-4 cursor-pointer rounded-xl border-primary-400 bg-primary-50'
                : 'border border-dashed rounded cursor-pointer hover:border-primary-400 hover:bg-primary-50/25'
            }`}
            onClick={() => setEnrollmentType(Enrollment.NEW)}
          >
            {enrollmentType === Enrollment.NEW && (
              <div className="absolute flex items-center justify-center w-10 h-10 text-white rounded-full -right-3 -top-3 bg-primary-400">
                <CheckIcon className="w-5 h-5" />
              </div>
            )}
            <h3 className="text-xl font-bold text-center">New Family</h3>
          </div>
          <div
            className={`relative flex flex-col items-center justify-center w-full p-5 md:w-1/2 border-2 border-primary-200 ${
              enrollmentType === Enrollment.CONTINUING
                ? 'border-4 cursor-pointer rounded-xl border-primary-400 bg-primary-50'
                : 'border border-dashed rounded cursor-pointer hover:border-primary-400 hover:bg-primary-50/25'
            }`}
            onClick={() => setEnrollmentType(Enrollment.CONTINUING)}
          >
            {enrollmentType === Enrollment.CONTINUING && (
              <div className="absolute flex items-center justify-center w-10 h-10 text-white rounded-full -right-3 -top-3 bg-primary-400">
                <CheckIcon className="w-5 h-5" />
              </div>
            )}
            <h3 className="text-xl font-bold text-center">Continuing Family</h3>
          </div>
        </div> */}
        <hr className="border border-dashed" />
        <div className="flex flex-row space-x-5">
          <div className="flex flex-col w-full">
            <label className="text-lg font-bold" htmlFor="txtMother">
              Incoming Grade Level <span className="ml-1 text-red-600">*</span>
            </label>
            <div className="flex flex-row">
              <div
                className={`relative inline-block w-full rounded ${
                  !incomingGradeLevel ? 'border-red-500 border-2' : 'border'
                }`}
              >
                <select
                  className={`w-full px-3 py-2 capitalize rounded appearance-none ${
                    orientationComplete || !gradeSelectionReady
                      ? 'bg-gray-100 cursor-not-allowed'
                      : ''
                  }`}
                  disabled={orientationComplete || !gradeSelectionReady}
                  onChange={(e) => {
                    const newGradeLevel = e.target.value;
                    setIncomingGradeLevel(newGradeLevel);
                    if (
                      program === Program.HOMESCHOOL_COTTAGE &&
                      !cottageSlotsAvailable
                    ) {
                      setProgram(Program.HOMESCHOOL_PROGRAM);
                      setCottageType(null);
                      setCottageSlotId(null);
                    }
                    // setAccreditation(null);
                  }}
                  value={incomingGradeLevel}
                >
                  {GRADE_LEVEL_GROUPS.map((group, index) => (
                    <optgroup key={index} label={group.name}>
                      {group.levels.map((level, index) => (
                        <option key={index} value={level}>
                          {GRADE_LEVEL[level]}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <div className="absolute inset-y-0 right-0 flex items-center px-2 pointer-events-none">
                  <ChevronDownIcon className="w-5 h-5" />
                </div>
              </div>
            </div>
            {orientationComplete ? (
              <p className="mt-1 text-sm text-gray-500">
                Grade level is locked to the orientation you completed.
              </p>
            ) : null}
          </div>
        </div>
        <div className="flex flex-row">
          <div
            className={`relative inline-block w-full rounded ${
              !schoolYear ? 'border-red-500 border-2' : 'border'
            }`}
          >
            <select
              className="w-full px-3 py-2 capitalize rounded appearance-none"
              onChange={(e) => {
                setSchoolYear(e.target.value);
              }}
              value={schoolYear}
            >
              <option value="">Please select School year...</option>
              <option value={SCHOOL_YEAR.SY_2026_2027}>
                {SCHOOL_YEAR.SY_2026_2027}
              </option>

              {/* {Object.keys(SCHOOL_YEAR).map((entry, index) => (
                    <option key={index} value={entry}>
                      {SCHOOL_YEAR[entry]}
                    </option>
                  ))} */}
            </select>
            <div className="absolute inset-y-0 right-0 flex items-center px-2 pointer-events-none">
              <ChevronDownIcon className="w-5 h-5" />
            </div>
          </div>
        </div>
        <div className="flex flex-col">
          <label className="text-lg font-bold" htmlFor="txtMother">
            Former School Name <span className="ml-1 text-red-600">*</span>
          </label>
          <div className="flex flex-row space-x-5">
            <input
              disabled={enrollmentType === Enrollment.CONTINUING}
              className={`px-3 py-2 rounded md:w-2/3 ${
                !formerSchoolName ? 'border-red-500 border-2' : 'border'
              }`}
              onChange={(e) => setFormerSchoolName(e.target.value)}
              placeholder="Former School Name"
              value={formerSchoolName}
            />
          </div>
        </div>
        <div className="flex flex-col">
          <label className="text-lg font-bold" htmlFor="txtMother">
            Former School Address <span className="ml-1 text-red-600">*</span>
          </label>
          <div className="relative flex flex-row space-x-5">
            <textarea
              disabled={enrollmentType === Enrollment.CONTINUING}
              className={`w-full px-3 py-2 rounded ${
                !formerSchoolAddress ? 'border-red-500 border-2' : 'border'
              }`}
              onChange={(e) => setFormerSchoolAddress(e.target.value)}
              placeholder="Former School Address"
              rows={3}
              value={formerSchoolAddress}
            ></textarea>
          </div>
        </div>
        {enrollmentType === 'NEW' && (
          <>
            <div className="flex flex-col">
              <label className="text-lg font-bold" htmlFor="txtMother">
                Former Registrar Full Name{' '}
                <span className="ml-1 text-red-600">*</span>
              </label>
              <div className="relative flex flex-row space-x-5">
                <input
                  className={`px-3 py-2 rounded md:w-2/3 ${
                    !formerRegistrar ? 'border-red-500 border-2' : 'border'
                  }`}
                  onChange={handleFormerRegistrar}
                  placeholder="Former Registrar Full Name"
                  value={formerRegistrar}
                />
              </div>
            </div>
            <div className="flex flex-col">
              <label className="text-lg font-bold" htmlFor="txtMother">
                Former Registrar Email{' '}
                <span className="ml-1 text-red-600">*</span>
              </label>
              <div className="relative flex flex-row space-x-5">
                <input
                  className={`px-3 py-2 rounded md:w-2/3 ${
                    !formerRegistrarEmail ? 'border-red-500 border-2' : 'border'
                  }`}
                  onChange={handleFormerRegistrarEmail}
                  placeholder="registrar@email.com"
                  value={formerRegistrarEmail}
                />
              </div>
            </div>
            <div className="flex flex-col">
              <label className="text-lg font-bold" htmlFor="txtMother">
                Former Registrar Contact Number{' '}
                <span className="ml-1 text-red-600">*</span>
              </label>
              <div className="relative flex flex-row space-x-5">
                <input
                  className={`px-3 py-2 rounded md:w-2/3 ${
                    !formerRegistrarNumber
                      ? 'border-red-500 border-2'
                      : 'border'
                  }`}
                  onChange={handleFormerRegistrarNumber}
                  placeholder="09XX-XXX-XXXX"
                  value={formerRegistrarNumber}
                />
              </div>
            </div>
          </>
        )}
      </div>
    );
  };

  const renderGuardianInformation = () => {
    return (
      <div className="flex flex-col p-5 space-y-5 overflow-auto">
        <div className="flex flex-col">
          <label className="text-lg font-bold" htmlFor="txtMother">
            Primary Guardian <span className="ml-1 text-red-600">*</span>
          </label>
          <div className="flex flex-col space-x-0 space-y-5 md:space-y-0 md:flex-row md:space-x-5">
            <input
              className={`px-3 py-2 rounded md:w-1/2 ${
                !primaryGuardianName ? 'border-red-500 border-2' : 'border'
              }`}
              placeholder="Primary Guardian's Full Name"
              onChange={handlePrimaryGuardianName}
              value={primaryGuardianName}
            />
            <input
              className={`px-3 py-2 rounded md:w-1/4 ${
                !primaryGuardianOccupation
                  ? 'border-red-500 border-2'
                  : 'border'
              }`}
              placeholder="Occupation"
              onChange={handlePrimaryGuardianOccupation}
              value={primaryGuardianOccupation}
            />
            <div
              className={`relative inline-block rounded md:w-1/4 ${
                !primaryGuardianType ? 'border-red-500 border-2' : 'border'
              }`}
            >
              <select
                className="w-full px-3 py-2 capitalize rounded appearance-none"
                onChange={handlePrimaryGuardianType}
                value={primaryGuardianType}
              >
                {Object.keys(GuardianType).map((key, index) => (
                  <option key={index} value={GuardianType[`${key}`]}>
                    {GuardianType[`${key}`].replace('_', ' ').toLowerCase()}
                  </option>
                ))}
              </select>
              <div className="absolute inset-y-0 right-0 flex items-center px-2 pointer-events-none">
                <ChevronDownIcon className="w-5 h-5" />
              </div>
            </div>
          </div>
        </div>
        <div className="flex flex-col">
          <input
            className={`px-3 py-2 rounded ${
              !primaryGuardianProfile ? 'border-red-500 border-2' : 'border'
            }`}
            placeholder="Primary Guardian's Facebook Profile Link"
            onChange={handlePrimaryGuardianProfile}
            value={primaryGuardianProfile}
          />
        </div>
        <div className="flex flex-col">
          <label className="text-lg font-bold" htmlFor="txtMother">
            Secondary Guardian <span className="ml-1 text-red-600">*</span>
          </label>
          <div className="flex flex-col space-x-0 space-y-5 md:space-y-0 md:flex-row md:space-x-5">
            <input
              className={`px-3 py-2 rounded md:w-1/2 ${
                !secondaryGuardianName ? 'border-red-500 border-2' : 'border'
              }`}
              placeholder="Secondary Guardian's Full Name"
              onChange={handleSecondaryGuardianName}
              value={secondaryGuardianName}
            />
            <input
              className={`px-3 py-2 rounded md:w-1/4 ${
                !secondaryGuardianOccupation
                  ? 'border-red-500 border-2'
                  : 'border'
              }`}
              placeholder="Occupation"
              onChange={handleSecondaryGuardianOccupation}
              value={secondaryGuardianOccupation}
            />
            <div
              className={`relative inline-block rounded md:w-1/4 ${
                !secondaryGuardianType ? 'border-red-500 border-2' : 'border'
              }`}
            >
              <select
                className="w-full px-3 py-2 capitalize rounded appearance-none"
                onChange={handleSecondaryGuardianType}
                value={secondaryGuardianType}
              >
                {Object.keys(GuardianType).map((key, index) => (
                  <option key={index} value={GuardianType[`${key}`]}>
                    {GuardianType[`${key}`].replace('_', ' ').toLowerCase()}
                  </option>
                ))}
              </select>
              <div className="absolute inset-y-0 right-0 flex items-center px-2 pointer-events-none">
                <ChevronDownIcon className="w-5 h-5" />
              </div>
            </div>
          </div>
        </div>
        <div className="flex flex-col">
          <input
            className={`px-3 py-2 rounded ${
              !secondaryGuardianProfile ? 'border-red-500 border-2' : 'border'
            }`}
            placeholder="Secondary Guardian's Facebook Profile Link"
            onChange={handleSecondaryGuardianProfile}
            value={secondaryGuardianProfile}
          />
        </div>
        <hr className="border border-dashed" />
        <div className="flex flex-col">
          <label className="text-lg font-bold" htmlFor="txtContactNumber">
            Contact Numbers <span className="ml-1 text-red-600">*</span>
          </label>
          <div className="flex flex-row md:w-1/2 space-x-5">
            <PhoneInput
              country={'ph'}
              value={mobileNumber}
              onChange={(value, countryData) =>
                handleMobileNumber(value, countryData)
              }
              inputProps={{
                name: 'mobile',
                required: true,
                autoFocus: false,
              }}
              enableSearch={true}
              searchPlaceholder="Search country"
              containerClass="w-full"
              buttonClass="bg-white border-r pr-2"
              inputStyle={{
                width: '100%',
                padding: '20px 50px',
                fontSize: '16px',
                border: validMobileNumber
                  ? '1px solid #d1d5db'
                  : '2px solid red',
                borderRadius: '6px',
                outline: 'none',
              }}
            />
          </div>
        </div>
        <div className="flex flex-col">
          <label className="text-lg font-bold" htmlFor="txtContactNumber">
            Telephone Number <span className="ml-1 text-red-600">*</span>
          </label>
          <div className="flex flex-row md:w-1/2 flex-row space-x-5">
            <input
              className={`px-3 py-2 rounded w-full ${
                !telephoneNumber ? 'border-red-500 border-2' : 'border'
              }`}
              placeholder="Telephone Number"
              onChange={handleTelephoneNumber}
              value={telephoneNumber}
            />
          </div>
        </div>
        <div className="flex flex-col">
          <label className="text-lg font-bold" htmlFor="txtMother">
            Additional Email <span className="ml-1 text-red-600">*</span>
          </label>
          <div className="flex flex-row space-x-5">
            <input
              className={`px-3 py-2 rounded md:w-1/2 ${
                !anotherEmail ? 'border-red-500 border-2' : 'border'
              }`}
              placeholder="another@email.com"
              onChange={handleAnotherEmail}
              value={anotherEmail}
            />
          </div>
        </div>
      </div>
    );
  };

  const renderTeacherInformation = () => {
    return (
      <div className="flex flex-col p-5 space-y-5 overflow-auto">
        <div className="flex flex-col">
          <label className="text-lg font-bold" htmlFor="txtMother">
            Who will teach the student?{' '}
            <span className="ml-1 text-red-600">*</span>
          </label>
          <div className="flex flex-col space-x-0 space-y-5 md:space-y-0 md:flex-row md:space-x-5">
            <input
              className={`px-3 py-2 rounded md:w-1/2 ${
                !primaryTeacherName ? 'border-red-500 border-2' : 'border'
              }`}
              placeholder="Guardian's Full Name"
              onChange={handlePrimaryTeacherName}
              value={primaryTeacherName}
            />
            <input
              className={`px-3 py-2 rounded md:w-1/4 ${
                !primaryTeacherAge ? 'border-red-500 border-2' : 'border'
              }`}
              placeholder="Age"
              onChange={handlePrimaryTeacherAge}
              value={primaryTeacherAge}
            />
            <input
              className={`px-3 py-2 rounded md:w-1/4 ${
                !primaryTeacherRelationship
                  ? 'border-red-500 border-2'
                  : 'border'
              }`}
              placeholder="Relationship"
              onChange={handlePrimaryTeacherRelationship}
              value={primaryTeacherRelationship}
            />
          </div>
        </div>

        <div className="flex flex-col">
          <input
            className={`px-3 py-2 rounded ${
              !primaryTeacherProfile ? 'border-red-500 border-2' : 'border'
            }`}
            placeholder="Guardian's Facebook Profile Link"
            onChange={handlePrimaryTeacherProfile}
            value={primaryTeacherProfile}
          />
        </div>
        <div className="flex flex-col">
          <label className="text-lg font-bold" htmlFor="txtMother">
            Highest Educational Attainment{' '}
            <span className="ml-1 text-red-600">*</span>
          </label>
          <div className="flex flex-col space-x-0 space-y-5 md:space-y-0 md:flex-row md:space-x-5">
            <input
              className={`px-3 py-2 rounded md:w-1/2 ${
                !primaryTeacherEducation ? 'border-red-500 border-2' : 'border'
              }`}
              placeholder="ex: College Graduate"
              onChange={handlePrimaryTeacherEducation}
              value={primaryTeacherEducation}
            />
          </div>
        </div>
      </div>
    );
  };

  const renderCurriculum = () => {
    return (
      <div className="flex flex-col p-5 space-y-5 overflow-auto">
        <label className="text-lg font-bold" htmlFor="txtMother">
          Select a Program <span className="ml-1 text-red-600">*</span>
        </label>
        <div className="flex flex-row">
          <div
            className={`relative inline-block w-full rounded ${
              !program ? 'border-red-500 border-2' : 'border'
            }`}
          >
            <select
              className="w-full px-3 py-2 capitalize rounded appearance-none"
              onChange={(e) => {
                setProgram(e.target.value);
                if (e.target.value !== Program.HOMESCHOOL_COTTAGE) {
                  setCottageSlotId(null);
                }
                // setAccreditation(null);
              }}
              value={program}
            >
              {Object.keys(PROGRAM).map((entry, index) => (
                <option
                  key={index}
                  disabled={
                    entry === Program.HOMESCHOOL_COTTAGE &&
                    !cottageSlotsAvailable
                  }
                  value={entry}
                >
                  {PROGRAM[entry].toLowerCase()}
                </option>
              ))}
            </select>
            <div className="absolute inset-y-0 right-0 flex items-center px-2 pointer-events-none">
              <ChevronDownIcon className="w-5 h-5" />
            </div>
          </div>
        </div>
        {!cottageSlotsAvailable && (
          <p className="text-sm text-gray-600">
            Homeschool Cottage is unavailable for{' '}
            {GRADE_LEVEL[incomingGradeLevel]?.toLowerCase() || 'the selected'}{' '}
            grade
            {schoolYear ? ` in school year ${schoolYear}` : ''} — no open time
            slots. Go back to Student Information and choose a school year and
            grade that match an available cottage slot (e.g. Grades 1–3 for Form
            1 slots).
          </p>
        )}
        {program === Program.HOMESCHOOL_COTTAGE && cottageSlots.length > 0 && (
          <>
            <hr className="border border-dashed" />
            <label className="text-lg font-bold" htmlFor="cottageSlot">
              Select a Cottage Time Slot
              <span className="ml-1 text-red-600">*</span>
            </label>
            <div className="flex flex-row">
              <div
                className={`relative inline-block w-full rounded ${
                  !cottageSlotId ? 'border-red-500 border-2' : 'border'
                }`}
              >
                <select
                  id="cottageSlot"
                  className="w-full px-3 py-2 rounded appearance-none"
                  onChange={(e) => {
                    setCottageSlotId(e.target.value || null);
                  }}
                  value={cottageSlotId || ''}
                >
                  <option value="">Please select a time slot...</option>
                  {cottageSlots.map((slot) => (
                    <option key={slot.id} value={slot.id}>
                      {`${slot.cottageSlotName} — ${slot.timeslot} (${slot.slots} left)`}
                    </option>
                  ))}
                </select>
                <div className="absolute inset-y-0 right-0 flex items-center px-2 pointer-events-none">
                  <ChevronDownIcon className="w-5 h-5" />
                </div>
              </div>
            </div>
          </>
        )}
        {program === Program.HOMESCHOOL_COTTAGE && (
          <>
            <hr className="border border-dashed" />
            <label className="text-lg font-bold" htmlFor="txtMother">
              Select a Cottage Type
              <span className="ml-1 text-red-600">*</span>
            </label>
            <div className="flex flex-row">
              <div
                className={`relative inline-block w-full rounded ${
                  !cottageType ? 'border-red-500 border-2' : 'border'
                }`}
              >
                <select
                  className="w-full px-3 py-2 capitalize rounded appearance-none"
                  onChange={(e) => {
                    if (e.target.value) {
                      setCottageType(e.target.value);
                    } else {
                      setCottageType(null);
                    }
                  }}
                  value={cottageType}
                >
                  <option value="">Please select cottage type...</option>
                  {Object.keys(COTTAGE_TYPE).map((entry, index) => (
                    <option key={index} value={entry}>
                      {COTTAGE_TYPE[entry]}
                    </option>
                  ))}
                </select>
                <div className="absolute inset-y-0 right-0 flex items-center px-2 pointer-events-none">
                  <ChevronDownIcon className="w-5 h-5" />
                </div>
              </div>
            </div>
          </>
        )}
        {/* <div className="flex flex-col space-x-0 space-y-5 md:flex-row md:space-x-5 md:space-y-0">
          <div
            className={`relative flex flex-col items-center justify-center w-full p-5 md:w-1/2 border-2 border-primary-200 ${
              program === Program.HOMESCHOOL_PROGRAM
                ? 'border-4 cursor-pointer rounded-xl border-primary-400 bg-primary-50'
                : 'border border-dashed rounded cursor-pointer hover:border-primary-400 hover:bg-primary-50/25'
            }`}
            onClick={() => {
              setProgram(Program.HOMESCHOOL_PROGRAM);
              setAccreditation(null);
            }}
          >
            {program === Program.HOMESCHOOL_PROGRAM && (
              <div className="absolute flex items-center justify-center w-10 h-10 text-white rounded-full -right-3 -top-3 bg-primary-400">
                <CheckIcon className="w-5 h-5" />
              </div>
            )}
            <h3 className="text-xl font-bold text-center">
              Homeschool Program
            </h3>
          </div>
          <div
            className={`relative flex flex-col items-center justify-center w-full p-5 md:w-1/2 border-2 border-primary-200 ${
              incomingGradeLevel === GradeLevel.K2 ||
              incomingGradeLevel === GradeLevel.GRADE_1 ||
              incomingGradeLevel === GradeLevel.GRADE_2 ||
              incomingGradeLevel === GradeLevel.GRADE_3 ||
              incomingGradeLevel === GradeLevel.GRADE_4 ||
              incomingGradeLevel === GradeLevel.GRADE_5 ||
              incomingGradeLevel === GradeLevel.GRADE_6 ||
              incomingGradeLevel === GradeLevel.GRADE_7 ||
              incomingGradeLevel === GradeLevel.GRADE_8 ||
              incomingGradeLevel === GradeLevel.GRADE_9 ||
              incomingGradeLevel === GradeLevel.GRADE_10
                ? program === Program.HOMESCHOOL_COTTAGE
                  ? 'border-4 cursor-pointer rounded-xl border-primary-400 bg-primary-50'
                  : 'border border-dashed rounded cursor-pointer hover:border-primary-400 hover:bg-primary-50/25'
                : 'bg-gray-300 opacity-25 rounded'
            }`}
            onClick={() => {
              if (
                incomingGradeLevel === GradeLevel.K2 ||
                incomingGradeLevel === GradeLevel.GRADE_1 ||
                incomingGradeLevel === GradeLevel.GRADE_2 ||
                incomingGradeLevel === GradeLevel.GRADE_3 ||
                incomingGradeLevel === GradeLevel.GRADE_4 ||
                incomingGradeLevel === GradeLevel.GRADE_5 ||
                incomingGradeLevel === GradeLevel.GRADE_6 ||
                incomingGradeLevel === GradeLevel.GRADE_7 ||
                incomingGradeLevel === GradeLevel.GRADE_8 ||
                incomingGradeLevel === GradeLevel.GRADE_9 ||
                incomingGradeLevel === GradeLevel.GRADE_10
              ) {
                setProgram(Program.HOMESCHOOL_COTTAGE);
                setAccreditation(null);
              }
            }}
          >
            {program === Program.HOMESCHOOL_COTTAGE && (
              <div className="absolute flex items-center justify-center w-10 h-10 text-white rounded-full -right-3 -top-3 bg-primary-400">
                <CheckIcon className="w-5 h-5" />
              </div>
            )}
            <h3 className="text-xl font-bold text-center">
              Homeschool Cottage
            </h3>
          </div>
        </div> */}
        <hr className="border border-dashed" />
        <label className="text-lg font-bold" htmlFor="txtMother">
          Select an Accreditation <span className="ml-1 text-red-600">*</span>
        </label>
        <div className="flex flex-row">
          <div
            className={`relative inline-block w-full rounded ${
              !accreditation ? 'border-red-500 border-2' : 'border'
            }`}
          >
            <select
              className="w-full px-3 py-2 capitalize rounded appearance-none"
              onChange={handleAccreditationChange}
              value={accreditation}
            >
              <option value="">Please select accreditation...</option>
              <option
                disabled={localAccreditationClosed}
                value={Accreditation.LOCAL}
              >
                {ACCREDITATION[Accreditation.LOCAL]}
                {localAccreditationClosed ? ' (Closed)' : ''}
              </option>
              <option
                disabled={
                  !(
                    incomingGradeLevel !== GradeLevel.PRESCHOOL &&
                    incomingGradeLevel !== GradeLevel.K1
                  )
                }
                value={Accreditation.INTERNATIONAL}
              >
                {ACCREDITATION[Accreditation.INTERNATIONAL]}
              </option>
              <option
                disabled={
                  dualAccreditationClosed ||
                  !(
                    incomingGradeLevel !== GradeLevel.PRESCHOOL &&
                    incomingGradeLevel !== GradeLevel.K1
                  )
                }
                value={Accreditation.DUAL}
              >
                {ACCREDITATION[Accreditation.DUAL]}
                {dualAccreditationClosed ? ' (Closed)' : ''}
              </option>
            </select>
            <div className="absolute inset-y-0 right-0 flex items-center px-2 pointer-events-none">
              <ChevronDownIcon className="w-5 h-5" />
            </div>
          </div>
        </div>
        {localAccreditationClosed && dualAccreditationClosed ? (
          <p className="text-sm text-amber-700">
            Local and Dual Accreditation enrollment is closed for Grades 1–12.
            International Accreditation remains open.
          </p>
        ) : localAccreditationClosed ? (
          <p className="text-sm text-amber-700">
            {LOCAL_ACCREDITATION_CLOSED_MESSAGE}
          </p>
        ) : dualAccreditationClosed ? (
          <p className="text-sm text-amber-700">
            {DUAL_ACCREDITATION_CLOSED_MESSAGE}
          </p>
        ) : null}
        <div className="flex flex-col space-x-0 space-y-5 md:flex-row md:space-x-5 md:space-y-0">
          {/* {program === Program.HOMESCHOOL_PROGRAM && (
            <>
              <div
                className={`relative flex flex-col items-center justify-center w-full p-5 md:w-1/3 border-2 border-primary-200 ${
                  accreditation === Accreditation.LOCAL
                    ? 'border-4 border-solid rounded-xl border-primary-200 bg-primary-50/50'
                    : 'border border-dashed rounded cursor-pointer hover:border-primary-200 hover:bg-primary-50/25'
                }`}
                onClick={() => setAccreditation(Accreditation.LOCAL)}
              >
                {accreditation === Accreditation.LOCAL && (
                  <div className="absolute flex items-center justify-center w-8 h-8 text-white rounded-full -right-3 -top-3 bg-primary-200">
                    <CheckIcon className="w-5 h-5" />
                  </div>
                )}
                <h3 className="flex flex-col font-medium text-center">
                  <span className="text-lg">Local Accreditation</span>
                  <span className="text-sm">(DepEd Accreditation)</span>
                </h3>
              </div>
              <div
                className={`relative flex flex-col items-center justify-center w-full p-5 md:w-1/3 border-2 border-primary-200 ${
                  incomingGradeLevel !== GradeLevel.PRESCHOOL &&
                  incomingGradeLevel !== GradeLevel.K1
                    ? accreditation === Accreditation.INTERNATIONAL
                      ? 'border-4 border-solid rounded-xl border-primary-200 bg-primary-50/50'
                      : 'border border-dashed rounded cursor-pointer hover:border-primary-200 hover:bg-primary-50/25'
                    : 'bg-gray-300 opacity-25 rounded'
                }`}
                onClick={() => {
                  if (
                    incomingGradeLevel !== GradeLevel.PRESCHOOL &&
                    incomingGradeLevel !== GradeLevel.K1
                  ) {
                    setAccreditation(Accreditation.INTERNATIONAL);
                  }
                }}
              >
                {accreditation === Accreditation.INTERNATIONAL && (
                  <div className="absolute flex items-center justify-center w-8 h-8 text-white rounded-full -right-3 -top-3 bg-primary-200">
                    <CheckIcon className="w-5 h-5" />
                  </div>
                )}
                <h3 className="flex flex-col font-medium text-center">
                  <span className="text-lg">International Accreditation</span>
                  <span className="text-sm">(US Accreditation)</span>
                </h3>
              </div>
              <div
                className={`relative flex flex-col items-center justify-center w-full p-5 md:w-1/3 border-2 border-primary-200 ${
                  incomingGradeLevel !== GradeLevel.PRESCHOOL &&
                  incomingGradeLevel !== GradeLevel.K1
                    ? accreditation === Accreditation.DUAL
                      ? 'border-4 border-solid rounded-xl border-primary-200 bg-primary-50/50'
                      : 'border border-dashed rounded cursor-pointer hover:border-primary-200 hover:bg-primary-50/25'
                    : 'bg-gray-300 opacity-25 rounded'
                }`}
                onClick={() => {
                  if (incomingGradeLevel !== GradeLevel.PRESCHOOL) {
                    setAccreditation(Accreditation.DUAL);
                  }
                }}
              >
                {accreditation === Accreditation.DUAL && (
                  <div className="absolute flex items-center justify-center w-8 h-8 text-white rounded-full -right-3 -top-3 bg-primary-200">
                    <CheckIcon className="w-5 h-5" />
                  </div>
                )}
                <h3 className="flex flex-col font-medium text-center">
                  <span className="text-lg">
                    Local and International Accreditation
                  </span>
                  <span className="text-sm">(Dual Accreditation)</span>
                </h3>
              </div>
            </>
          )} */}
          {/* {program === Program.HOMESCHOOL_COTTAGE && (
            <>
              <div
                className={`relative flex flex-col items-center justify-center w-full p-5 md:w-1/4 border-2 border-primary-200 ${
                  incomingGradeLevel === GradeLevel.K2
                    ? accreditation === Accreditation.LOCAL
                      ? 'border-4 rounded-xl border-primary-200 bg-primary-50/50'
                      : 'border border-dashed rounded cursor-pointer hover:border-primary-200 hover:bg-primary-50/25'
                    : 'bg-gray-300 opacity-25 rounded'
                }`}
                onClick={() => {
                  if (incomingGradeLevel === GradeLevel.K2) {
                    setAccreditation(Accreditation.LOCAL);
                  }
                }}
              >
                {accreditation === Accreditation.LOCAL && (
                  <div className="absolute flex items-center justify-center w-8 h-8 text-white rounded-full -right-3 -top-3 bg-primary-200">
                    <CheckIcon className="w-5 h-5" />
                  </div>
                )}
                <h3 className="flex flex-col font-medium text-center">
                  <span className="text-lg">Local</span>
                  <span className="text-sm">(K2)</span>
                </h3>
              </div>
              <div
                className={`relative flex flex-col items-center justify-center w-full p-5 md:w-1/4 border-2 border-primary-200 ${
                  incomingGradeLevel === GradeLevel.GRADE_1 ||
                  incomingGradeLevel === GradeLevel.GRADE_2 ||
                  incomingGradeLevel === GradeLevel.GRADE_3
                    ? accreditation === Accreditation.FORM_ONE
                      ? 'border-4 rounded-xl border-primary-200 bg-primary-50/50'
                      : 'border border-dashed rounded cursor-pointer hover:border-primary-200 hover:bg-primary-50/25'
                    : 'bg-gray-300 opacity-25 rounded'
                }`}
                onClick={() => {
                  if (
                    incomingGradeLevel === GradeLevel.GRADE_1 ||
                    incomingGradeLevel === GradeLevel.GRADE_2 ||
                    incomingGradeLevel === GradeLevel.GRADE_3
                  ) {
                    setAccreditation(Accreditation.FORM_ONE);
                  }
                }}
              >
                {accreditation === Accreditation.FORM_ONE && (
                  <div className="absolute flex items-center justify-center w-8 h-8 text-white rounded-full -right-3 -top-3 bg-primary-200">
                    <CheckIcon className="w-5 h-5" />
                  </div>
                )}
                <h3 className="flex flex-col font-medium text-center">
                  <span className="text-lg">Form 1</span>
                  <span className="text-sm">(Grades 1 - 3)</span>
                </h3>
              </div>
              <div
                className={`relative flex flex-col items-center justify-center w-full p-5 md:w-1/4 border-2 border-primary-200 ${
                  incomingGradeLevel === GradeLevel.GRADE_4 ||
                  incomingGradeLevel === GradeLevel.GRADE_5 ||
                  incomingGradeLevel === GradeLevel.GRADE_6
                    ? accreditation === Accreditation.FORM_TWO
                      ? 'border-4 rounded-xl border-primary-200 bg-primary-50/50'
                      : 'border border-dashed rounded cursor-pointer hover:border-primary-200 hover:bg-primary-50/25'
                    : 'bg-gray-300 opacity-25 rounded'
                }`}
                onClick={() => {
                  if (
                    incomingGradeLevel === GradeLevel.GRADE_4 ||
                    incomingGradeLevel === GradeLevel.GRADE_5 ||
                    incomingGradeLevel === GradeLevel.GRADE_6
                  ) {
                    setAccreditation(Accreditation.FORM_TWO);
                  }
                }}
              >
                {accreditation === Accreditation.FORM_TWO && (
                  <div className="absolute flex items-center justify-center w-8 h-8 text-white rounded-full -right-3 -top-3 bg-primary-200">
                    <CheckIcon className="w-5 h-5" />
                  </div>
                )}
                <h3 className="flex flex-col font-medium text-center">
                  <span className="text-lg">Form 2</span>
                  <span className="text-sm">(Grades 4 - 6)</span>
                </h3>
              </div>
              <div
                className={`relative flex flex-col items-center justify-center w-full p-5 md:w-1/4 border-2 border-primary-200 ${
                  incomingGradeLevel === GradeLevel.GRADE_7 ||
                  incomingGradeLevel === GradeLevel.GRADE_8 ||
                  incomingGradeLevel === GradeLevel.GRADE_9 ||
                  incomingGradeLevel === GradeLevel.GRADE_10
                    ? accreditation === Accreditation.FORM_THREE
                      ? 'border-4 rounded-xl border-primary-200 bg-primary-50/50'
                      : 'border border-dashed rounded cursor-pointer hover:border-primary-200 hover:bg-primary-50/25'
                    : 'bg-gray-300 opacity-25 rounded'
                }`}
                onClick={() => {
                  if (
                    incomingGradeLevel === GradeLevel.GRADE_7 ||
                    incomingGradeLevel === GradeLevel.GRADE_8 ||
                    incomingGradeLevel === GradeLevel.GRADE_9 ||
                    incomingGradeLevel === GradeLevel.GRADE_10
                  ) {
                    setAccreditation(Accreditation.FORM_THREE);
                  }
                }}
              >
                {accreditation === Accreditation.FORM_THREE && (
                  <div className="absolute flex items-center justify-center w-8 h-8 text-white rounded-full -right-3 -top-3 bg-primary-200">
                    <CheckIcon className="w-5 h-5" />
                  </div>
                )}
                <h3 className="flex flex-col font-medium text-center">
                  <span className="text-lg">Form 3</span>
                  <span className="text-sm">(Grades 7 - 10)</span>
                </h3>
              </div>
            </>
          )} */}
        </div>
        <AgreementReadGate
          title="Parent Partnership Agreement"
          buttonLabel="Click here to read the Parent Partnership Agreement"
          hasRead={hasReadPartnershipAgreement}
          readAt={partnershipAgreementReadAt}
          modalOpen={partnershipAgreementModalOpen}
          onOpen={() => setPartnershipAgreementModalOpen(true)}
          onClose={() => setPartnershipAgreementModalOpen(false)}
          onAcknowledge={() => {
            setHasReadPartnershipAgreement(true);
            setPartnershipAgreementReadAt(new Date());
            setPartnershipAgreementModalOpen(false);
          }}
        >
          <ParentPartnershipAgreementContent inModal />
        </AgreementReadGate>
        <MediaConsentSection
          mediaConsent={mediaConsent}
          onChange={setMediaConsent}
          disabled={!hasReadPartnershipAgreement}
        />
        <EnrollmentAgreementSignatureSection
          primaryGuardianName={primaryGuardianName}
          enrollmentSigCanvas={enrollmentSigCanvas}
          enrollmentAgreementSignatureLink={enrollmentAgreementSignatureLink}
          enrollmentSignatureProgress={enrollmentSignatureProgress}
          enrollmentAgreementSignatureDate={enrollmentAgreementSignatureDate}
          onClear={clearEnrollmentSignature}
          onSave={saveEnrollmentSignature}
          disabled={!hasReadPartnershipAgreement}
        />
      </div>
    );
  };

  const renderSchoolFees = () => {
    const programFeeByAccreditation = programFee?.tuitionFees.find(
      (tuition) => tuition.type === accreditation,
    );

    return (
      programFeeByAccreditation && (
        <div className="flex flex-col p-5 space-y-5 overflow-auto">
          <div>
            <p>{ENROLLMENT_TYPE[enrollmentType]} Enrollment</p>
            <h2 className="text-2xl text-primary-500">
              {PROGRAM[program]} for {GRADE_LEVEL[incomingGradeLevel]} -{' '}
              {ACCREDITATION[accreditation]}
            </h2>
          </div>
          <label className="text-lg font-bold" htmlFor="txtMother">
            Select Payment Type <span className="ml-1 text-red-600">*</span>
          </label>
          <div
            className={`relative inline-block w-full rounded ${
              !payment ? 'border-red-500 border-2' : 'border'
            }`}
          >
            <select
              className="w-full px-3 py-2 capitalize rounded appearance-none"
              onChange={(e) => {
                setPayment(e.target.value ? e.target.value : null);

                if (e.target.value === PaymentType.ANNUAL) {
                  setFee(programFeeByAccreditation?.paymentTerms[0]);
                } else if (e.target.value === PaymentType.SEMI_ANNUAL) {
                  setFee(programFeeByAccreditation?.paymentTerms[1]);
                } else if (e.target.value === PaymentType.QUARTERLY) {
                  setFee(programFeeByAccreditation?.paymentTerms[2]);
                } else if (e.target.value === PaymentType.MONTHLY) {
                  setFee(programFeeByAccreditation?.paymentTerms[3]);
                }
              }}
              value={payment}
            >
              <option value="">Please select payment type...</option>
              <option value={PaymentType.ANNUAL}>Full Payment</option>
              <option value={PaymentType.SEMI_ANNUAL}>
                Three (3) Term Payment (Initial Fee + Two Payment Term Fees)
              </option>
              <option value={PaymentType.QUARTERLY}>
                Four (4) Term Payment (Initial Fee + Three Payment Term Fees)
              </option>
              {programFeeByAccreditation?.paymentTerms[3] && (
                <option value={PaymentType.MONTHLY}>
                  Monthly Term Payment (Initial Fee + Monthly Payment Term Fees)
                </option>
              )}
            </select>
            <div className="absolute inset-y-0 right-0 flex items-center px-2 pointer-events-none">
              <ChevronDownIcon className="w-5 h-5" />
            </div>
          </div>
          <hr />
          <div className="relative flex flex-row space-x-5">
            <div
              className={`flex flex-col md:flex-row space-y-5 md:space-y-0 md:items-center md:justify-between w-full px-5 py-3 hover:shadow-lg border-2 border-primary-200 ${
                payment === PaymentType.ANNUAL
                  ? 'border-4 cursor-pointer rounded-xl border-primary-400 bg-primary-50'
                  : 'border border-dashed rounded cursor-pointer hover:border-primary-400 hover:bg-primary-50/25'
              }`}
              onClick={() => {
                setPayment(PaymentType.ANNUAL);
                setFee(programFeeByAccreditation?.paymentTerms[0]);
              }}
            >
              {payment === PaymentType.ANNUAL && (
                <div className="absolute flex items-center justify-center w-8 h-8 text-white rounded-full -right-3 -top-3 bg-primary-200">
                  <CheckIcon className="w-5 h-5" />
                </div>
              )}
              <div>
                <h3 className="text-xl font-bold">Full Payment</h3>
                <div>
                  <span>
                    Initial Payment:{' '}
                    {new Intl.NumberFormat('en-US', {
                      style: 'currency',
                      currency: 'PHP',
                    }).format(
                      programFeeByAccreditation?.paymentTerms[0]?.fullPayment ||
                        0,
                    )}
                  </span>
                </div>
              </div>
              <h3 className="text-xl font-bold">
                <span>
                  {new Intl.NumberFormat('en-US', {
                    style: 'currency',
                    currency: 'PHP',
                  }).format(
                    programFeeByAccreditation?.paymentTerms[0]?.fullPayment ||
                      0,
                  )}
                </span>
              </h3>
            </div>
          </div>
          <div className="relative flex flex-row space-x-5">
            <div
              className={`flex flex-col md:flex-row space-y-5 md:space-y-0 md:items-center md:justify-between w-full px-5 py-3 hover:shadow-lg border-2 border-primary-200 ${
                payment === PaymentType.SEMI_ANNUAL
                  ? 'border-4 cursor-pointer rounded-xl border-primary-400 bg-primary-50'
                  : 'border border-dashed rounded cursor-pointer hover:border-primary-400 hover:bg-primary-50/25'
              }`}
              onClick={() => {
                setPayment(PaymentType.SEMI_ANNUAL);
                setFee(programFeeByAccreditation?.paymentTerms[1]);
              }}
            >
              {payment === PaymentType.SEMI_ANNUAL && (
                <div className="absolute flex items-center justify-center w-8 h-8 text-white rounded-full -right-3 -top-3 bg-primary-200">
                  <CheckIcon className="w-5 h-5" />
                </div>
              )}
              <div>
                <h3 className="text-xl font-bold">Three (3) Term Payment</h3>
                <div>
                  <span>
                    Initial Fee:{' '}
                    {new Intl.NumberFormat('en-US', {
                      style: 'currency',
                      currency: 'PHP',
                    }).format(
                      programFeeByAccreditation?.paymentTerms[1]?.downPayment ||
                        0,
                    )}{' '}
                    +
                  </span>
                  <span>
                    (
                    {new Intl.NumberFormat('en-US', {
                      style: 'currency',
                      currency: 'PHP',
                    }).format(
                      programFeeByAccreditation?.paymentTerms[1]
                        ?.secondPayment || 0,
                    )}{' '}
                    +{' '}
                    {new Intl.NumberFormat('en-US', {
                      style: 'currency',
                      currency: 'PHP',
                    }).format(
                      programFeeByAccreditation?.paymentTerms[1]
                        ?.thirdPayment || 0,
                    )}
                    )
                  </span>
                </div>
              </div>
              <h3 className="text-xl font-bold">
                {new Intl.NumberFormat('en-US', {
                  style: 'currency',
                  currency: 'PHP',
                }).format(
                  programFeeByAccreditation?.paymentTerms[1]?.downPayment +
                    programFeeByAccreditation?.paymentTerms[1]?.secondPayment +
                    programFeeByAccreditation?.paymentTerms[1]?.thirdPayment ||
                    0,
                )}
              </h3>
            </div>
          </div>
          <div className="relative flex flex-row space-x-5">
            <div
              className={`flex flex-col md:flex-row space-y-5 md:space-y-0 md:items-center md:justify-between w-full px-5 py-3 hover:shadow-lg border-2 border-primary-200 ${
                payment === PaymentType.QUARTERLY
                  ? 'border-4 cursor-pointer rounded-xl border-primary-400 bg-primary-50'
                  : 'border border-dashed rounded cursor-pointer hover:border-primary-400 hover:bg-primary-50/25'
              }`}
              onClick={() => {
                setPayment(PaymentType.QUARTERLY);
                setFee(programFeeByAccreditation?.paymentTerms[2]);
              }}
            >
              {payment === PaymentType.QUARTERLY && (
                <div className="absolute flex items-center justify-center w-8 h-8 text-white rounded-full -right-3 -top-3 bg-primary-200">
                  <CheckIcon className="w-5 h-5" />
                </div>
              )}
              <div>
                <h3 className="text-xl font-bold">Four (4) Term Payment</h3>
                <div>
                  <span>
                    Initial Fee:{' '}
                    {new Intl.NumberFormat('en-US', {
                      style: 'currency',
                      currency: 'PHP',
                    }).format(
                      programFeeByAccreditation?.paymentTerms[2]?.downPayment ||
                        0,
                    )}{' '}
                    +
                  </span>
                  <span>
                    (
                    {new Intl.NumberFormat('en-US', {
                      style: 'currency',
                      currency: 'PHP',
                    }).format(
                      programFeeByAccreditation?.paymentTerms[2]
                        ?.secondPayment || 0,
                    )}{' '}
                    +{' '}
                    {new Intl.NumberFormat('en-US', {
                      style: 'currency',
                      currency: 'PHP',
                    }).format(
                      programFeeByAccreditation?.paymentTerms[2]
                        ?.thirdPayment || 0,
                    )}{' '}
                    +{' '}
                    {new Intl.NumberFormat('en-US', {
                      style: 'currency',
                      currency: 'PHP',
                    }).format(
                      programFeeByAccreditation?.paymentTerms[2]
                        ?.fourthPayment || 0,
                    )}
                    )
                  </span>
                </div>
              </div>
              <h3 className="text-xl font-bold">
                {new Intl.NumberFormat('en-US', {
                  style: 'currency',
                  currency: 'PHP',
                }).format(
                  programFeeByAccreditation?.paymentTerms[2]?.downPayment +
                    programFeeByAccreditation?.paymentTerms[2]?.secondPayment +
                    programFeeByAccreditation?.paymentTerms[2]?.thirdPayment +
                    programFeeByAccreditation?.paymentTerms[2]?.fourthPayment ||
                    0,
                )}
              </h3>
            </div>
          </div>
          <div className="relative flex flex-row space-x-5">
            {programFeeByAccreditation?.paymentTerms[3] && (
              <div
                className={`flex flex-col md:flex-row space-y-5 md:space-y-0 md:items-center md:justify-between w-full px-5 py-3 hover:shadow-lg border-2 border-primary-200 ${
                  payment === PaymentType.MONTHLY
                    ? 'border-4 cursor-pointer rounded-xl border-primary-400 bg-primary-50'
                    : 'border border-dashed rounded cursor-pointer hover:border-primary-400 hover:bg-primary-50/25'
                }`}
                onClick={() => {
                  setPayment(PaymentType.MONTHLY);
                  setFee(programFeeByAccreditation?.paymentTerms[3]);
                }}
              >
                {payment === PaymentType.MONTHLY && (
                  <div className="absolute flex items-center justify-center w-8 h-8 text-white rounded-full -right-3 -top-3 bg-primary-200">
                    <CheckIcon className="w-5 h-5" />
                  </div>
                )}
                <div>
                  <h3 className="text-xl font-bold">Monthly Term Payment</h3>
                  <div>
                    <span>
                      Initial Fee:{' '}
                      {new Intl.NumberFormat('en-US', {
                        style: 'currency',
                        currency: 'PHP',
                      }).format(
                        programFeeByAccreditation?.paymentTerms[3]
                          ?.downPayment || 0,
                      )}{' '}
                      +{' '}
                    </span>
                    <span>
                      {monthIndex} monthly payment(s) of{' '}
                      {new Intl.NumberFormat('en-US', {
                        style: 'currency',
                        currency: 'PHP',
                      }).format(monthlyPayment)}
                      {/* (
                      {new Intl.NumberFormat('en-US', {
                        style: 'currency',
                        currency: 'PHP',
                      }).format(
                        programFeeByAccreditation?.paymentTerms[3]?.secondPayment || 0
                      )}{' '}
                      +{' '}
                      {new Intl.NumberFormat('en-US', {
                        style: 'currency',
                        currency: 'PHP',
                      }).format(
                        programFeeByAccreditation?.paymentTerms[3]?.thirdPayment || 0
                      )}{' '}
                      +{' '}
                      {new Intl.NumberFormat('en-US', {
                        style: 'currency',
                        currency: 'PHP',
                      }).format(
                        programFeeByAccreditation?.paymentTerms[3]?.fourthPayment || 0
                      )}
                      +{' '}
                      {new Intl.NumberFormat('en-US', {
                        style: 'currency',
                        currency: 'PHP',
                      }).format(
                        programFeeByAccreditation?.paymentTerms[3]?.fifthPayment || 0
                      )}
                      +{' '}
                      {new Intl.NumberFormat('en-US', {
                        style: 'currency',
                        currency: 'PHP',
                      }).format(
                        programFeeByAccreditation?.paymentTerms[3]?.sixthPayment || 0
                      )}
                      +{' '}
                      {new Intl.NumberFormat('en-US', {
                        style: 'currency',
                        currency: 'PHP',
                      }).format(
                        programFeeByAccreditation?.paymentTerms[3]?.seventhPayment || 0
                      )}
                      +{' '}
                      {new Intl.NumberFormat('en-US', {
                        style: 'currency',
                        currency: 'PHP',
                      }).format(
                        programFeeByAccreditation?.paymentTerms[3]?.eighthPayment || 0
                      )}
                      +{' '}
                      {new Intl.NumberFormat('en-US', {
                        style: 'currency',
                        currency: 'PHP',
                      }).format(
                        programFeeByAccreditation?.paymentTerms[3]?.ninthPayment || 0
                      )}
                      ) */}
                    </span>
                  </div>
                </div>
                <h3 className="text-xl font-bold">
                  {new Intl.NumberFormat('en-US', {
                    style: 'currency',
                    currency: 'PHP',
                  }).format(
                    programFeeByAccreditation?.paymentTerms[3]?.downPayment +
                      programFeeByAccreditation?.paymentTerms[3]
                        ?.secondPayment +
                      programFeeByAccreditation?.paymentTerms[3]?.thirdPayment +
                      programFeeByAccreditation?.paymentTerms[3]
                        ?.fourthPayment +
                      programFeeByAccreditation?.paymentTerms[3]?.fifthPayment +
                      programFeeByAccreditation?.paymentTerms[3]?.sixthPayment +
                      programFeeByAccreditation?.paymentTerms[3]
                        ?.seventhPayment +
                      programFeeByAccreditation?.paymentTerms[3]
                        ?.eighthPayment +
                      programFeeByAccreditation?.paymentTerms[3]
                        ?.ninthPayment || 0,
                  )}
                </h3>
              </div>
            )}
          </div>

          <AgreementReadGate
            title="General Policies on Payment of Tuition Fees, Refund and Withdrawal or Transfer Policy"
            buttonLabel="Click here to read the Payment, Refund and Withdrawal Policy"
            hasRead={hasReadPaymentPolicies}
            readAt={paymentPoliciesReadAt}
            modalOpen={paymentPoliciesModalOpen}
            onOpen={() => setPaymentPoliciesModalOpen(true)}
            onClose={() => setPaymentPoliciesModalOpen(false)}
            onAcknowledge={() => {
              setHasReadPaymentPolicies(true);
              setPaymentPoliciesReadAt(new Date());
              setPaymentPoliciesModalOpen(false);
            }}
          >
            <PaymentPoliciesText inModal />
          </AgreementReadGate>
          <PaymentPolicySignatureSection
            sigCanvas={sigCanvas}
            signatureLink={signatureLink}
            signatureProgress={signatureProgress}
            onClear={clearSignature}
            onSave={saveSignature}
            disabled={!hasReadPaymentPolicies}
          />
          <div>
            <p>
              By completing and submitting this form, we agree to follow the
              terms listed above in the General Policies on Payment of Tuition
              Fees, Refund and Withdrawal or Transfer Policy. We understand that
              this agreement is bona fide and will be enforced. Living Pupil
              Homeschool reserves the right to amend this Agreement.
            </p>
            <hr className="my-5 border border-dashed" />
            <div className="flex flex-col mt-5 space-x-0 space-y-5 md:flex-row md:justify-between md:space-x-5 md:space-y-0">
              <div className="space-y-3 md:w-1/2">
                <label className="text-lg font-bold" htmlFor="txtMother">
                  Select Payment Method
                  <span className="ml-1 text-red-600">*</span>
                </label>
                <div className="flex flex-row">
                  <div className="relative inline-block w-full border rounded">
                    <select
                      className="w-full px-3 py-2 capitalize rounded appearance-none"
                      onChange={(e) => {
                        setPaymentMethod(
                          e.target.value ? e.target.value : null,
                        );
                      }}
                      value={paymentMethod}
                    >
                      <option value="">Please select payment method...</option>
                      <option value={Fees.ONLINE}>
                        Online Banking (+ Php 10.00)
                      </option>
                      <option value={Fees.OTC}>
                        Over-the-Counter Banking (+ Php 15.00)
                      </option>
                      <option value={Fees.PAYMENT_CENTERS}>
                        Payment Centers (+ Php 20.00)
                      </option>
                    </select>
                    <div className="absolute inset-y-0 right-0 flex items-center px-2 pointer-events-none">
                      <ChevronDownIcon className="w-5 h-5" />
                    </div>
                  </div>
                </div>
                {/* <div
                className={`flex items-center px-5 py-5 space-x-3 text-gray-600 bg-gray-100 rounded cursor-pointer ${
                  paymentMethod === Fees.ONLINE
                    ? 'border-green-600 text-green-500 border-2'
                    : 'border'
                }`}
                onClick={() => setPaymentMethod(Fees.ONLINE)}
              >
                {paymentMethod === Fees.ONLINE ? (
                  <CheckCircleIconSolid className="w-5 h-5 text-green-500" />
                ) : (
                  <CheckCircleIcon className="w-5 h-5 text-gray-400" />
                )}
                <span>Online Banking (+ Php 10.00)</span>
              </div>
              <div
                className={`flex items-center px-5 py-5 space-x-3 text-gray-600 bg-gray-100 rounded cursor-pointer ${
                  paymentMethod === Fees.OTC
                    ? 'border-green-600 text-green-500 border-2'
                    : 'border'
                }`}
                onClick={() => setPaymentMethod(Fees.OTC)}
              >
                {paymentMethod === Fees.OTC ? (
                  <CheckCircleIconSolid className="w-5 h-5 text-green-500" />
                ) : (
                  <CheckCircleIcon className="w-5 h-5 text-gray-400" />
                )}
                <span>Over-the-Counter Banking (+ Php 15.00)</span>
              </div>
              <div
                className={`flex items-center px-5 py-5 space-x-3 text-gray-600 bg-gray-100 rounded cursor-pointer ${
                  paymentMethod === Fees.PAYMENT_CENTERS
                    ? 'border-green-600 text-green-500 border-2'
                    : 'border'
                }`}
                onClick={() => setPaymentMethod(Fees.PAYMENT_CENTERS)}
              >
                {paymentMethod === Fees.PAYMENT_CENTERS ? (
                  <CheckCircleIconSolid className="w-5 h-5 text-green-500" />
                ) : (
                  <CheckCircleIcon className="w-5 h-5 text-gray-400" />
                )}
                <span>Payment Centers (+ Php 20.00)</span>
              </div> */}
                <div className="flex flex-col py-5">
                  <label className="text-lg font-bold" htmlFor="txtMother">
                    Discount Code
                  </label>
                  <div className="flex border rounded">
                    <input
                      className="w-3/4 px-3 py-2 rounded-l"
                      onChange={(e) => {
                        setDiscountCode(e.target.value);
                        setDiscount(null);
                      }}
                      placeholder="Input discount code here"
                      value={discountCode}
                    />
                    <button
                      className="w-1/4 rounded-r bg-secondary-500 hover:bg-secondary-400"
                      disabled={isSubmittingCode}
                      onClick={applyDiscount}
                    >
                      Apply
                    </button>
                  </div>
                </div>
              </div>
              <div className="flex flex-col space-y-3 md:w-1/2">
                <label
                  className="text-lg font-medium text-primary-300"
                  htmlFor="txtMother"
                >
                  {payment === PaymentType.ANNUAL
                    ? 'Full Payment'
                    : 'Initial Fees'}{' '}
                  Summary for <span className="">{PAYMENT_TYPE[payment]}</span>{' '}
                  Payments
                </label>
                <div className="flex flex-col justify-between border rounded bg-gray-50">
                  <div className="flex items-center justify-between p-5 space-x-5 border-b">
                    <div>
                      <h5 className="font-medium">Enrollment Fee</h5>
                      <h6 className="text-xs text-gray-400">
                        Based on payment type selection
                      </h6>
                    </div>
                    <div className="text-right">
                      <span>
                        {new Intl.NumberFormat('en-US', {
                          style: 'currency',
                          currency: 'PHP',
                        }).format(
                          (fee?._type === 'fullTermPayment'
                            ? fee?.fullPayment
                            : fee?.downPayment) || 0,
                        )}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between p-5 space-x-5">
                    <div>
                      <h5 className="font-medium">Payment Gateway Fee</h5>
                      <h6 className="text-xs text-gray-400">
                        Based on payment method selection
                      </h6>
                    </div>
                    <div className="text-right">
                      <span>
                        {new Intl.NumberFormat('en-US', {
                          style: 'currency',
                          currency: 'PHP',
                        }).format(FEES[paymentMethod] || 0)}
                      </span>
                    </div>
                  </div>
                  {fee?._type === 'fullTermPayment' && (
                    <div className="flex items-center justify-between p-5 space-x-5 border-b">
                      <div>
                        <h5 className="font-medium">Miscellaneous Fee</h5>
                        <h6 className="text-xs text-gray-400">
                          Enrollment miscellaneous fee
                        </h6>
                      </div>
                      <div className="text-right">
                        <span>
                          {new Intl.NumberFormat('en-US', {
                            style: 'currency',
                            currency: 'PHP',
                          }).format(500)}
                        </span>
                      </div>
                    </div>
                  )}
                  <div className="flex items-center justify-between p-5 space-x-5">
                    <div>
                      <h5 className="font-medium">Discount</h5>
                      <h6 className="text-xs text-gray-400">
                        Based on applied discount code:{' '}
                        <span className="font-bold text-green-600">
                          {discountCode || '-'}{' '}
                          {`${
                            discount
                              ? `(${Number(discount.value).toFixed(2)}${
                                  discount.type === 'VALUE' ? 'Php' : '%'
                                })`
                              : ''
                          }`}
                        </span>
                      </h6>
                      {fee && fee?._type !== 'fullTermPayment' && (
                        <p className="text-xs text-semibold text-primary-500">
                          <strong>NOTE:</strong> Discount will be applied on the
                          second payment.
                        </p>
                      )}
                    </div>
                    <div className="text-right">
                      <span className={discount ? 'text-red-600' : ''}>
                        {new Intl.NumberFormat('en-US', {
                          style: 'currency',
                          currency: 'PHP',
                        }).format(
                          discount
                            ? discount.type === 'VALUE'
                              ? (discount?.code
                                  ?.toLowerCase()
                                  .includes('pastor')
                                  ? Math.ceil(
                                      fee?._type === 'fullTermPayment'
                                        ? fee?.fullPayment
                                        : fee?._type === 'threeTermPayment'
                                          ? fee?.downPayment +
                                            fee?.secondPayment +
                                            fee?.thirdPayment
                                          : fee?._type === 'fourTermPayment'
                                            ? fee?.downPayment +
                                              fee?.secondPayment +
                                              fee?.thirdPayment +
                                              fee?.fourthPayment
                                            : fee?.downPayment +
                                              fee?.secondPayment +
                                              fee?.thirdPayment +
                                              fee?.fourthPayment +
                                              fee?.fifthPayment +
                                              fee?.sixthPayment +
                                              fee?.seventhPayment +
                                              fee?.eighthPayment +
                                              fee.ninthPayment,
                                    ) - discount.value
                                  : Number(discount.value).toFixed(2)) * -1
                              : Math.ceil(
                                  fee?._type === 'fullTermPayment'
                                    ? fee?.fullPayment // Annual: discount = % of all payments (fullPayment)
                                    : fee?._type === 'threeTermPayment'
                                      ? fee?.downPayment +
                                        fee?.secondPayment +
                                        fee?.thirdPayment // Semi-annual: discount = % of all payments
                                      : fee?._type === 'fourTermPayment'
                                        ? fee?.downPayment +
                                          fee?.secondPayment +
                                          fee?.thirdPayment +
                                          fee?.fourthPayment // Quarterly: discount = % of all payments
                                        : fee?.downPayment +
                                          fee?.secondPayment +
                                          fee?.thirdPayment +
                                          fee?.fourthPayment +
                                          fee?.fifthPayment +
                                          fee?.sixthPayment +
                                          fee?.seventhPayment +
                                          fee?.eighthPayment +
                                          fee?.ninthPayment, // Monthly: discount = % of all payments
                                ) *
                                (discount.value / 100) *
                                -1
                            : 0,
                        )}
                      </span>
                    </div>
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between p-5 space-x-5 bg-gray-100 border-t border-dashed">
                    <div>
                      <h5 className="font-bold">
                        {fee?._type === 'fullTermPayment'
                          ? 'Total Payable'
                          : 'Initial Fee'}
                      </h5>
                      <h6 className="text-xs text-primary-500">
                        <strong>NOTE</strong>: Succeeding payments will always
                        incur payment gateway fees per transaction and see
                        breakdown for applicable discounts
                      </h6>
                    </div>
                    <div className="text-right">
                      <span>
                        {new Intl.NumberFormat('en-US', {
                          style: 'currency',
                          currency: 'PHP',
                        }).format(
                          (fee?._type === 'fullTermPayment'
                            ? fee?.fullPayment -
                              (discount
                                ? discount?.type === 'VALUE'
                                  ? discount?.code
                                      ?.toLowerCase()
                                      .includes('pastor')
                                    ? Math.ceil(
                                        fee?._type === 'fullTermPayment'
                                          ? fee?.fullPayment
                                          : fee?._type === 'threeTermPayment'
                                            ? fee?.downPayment +
                                              fee?.secondPayment +
                                              fee?.thirdPayment
                                            : fee?._type === 'fourTermPayment'
                                              ? fee?.downPayment +
                                                fee?.secondPayment +
                                                fee?.thirdPayment +
                                                fee?.fourthPayment
                                              : fee?.downPayment +
                                                fee?.secondPayment +
                                                fee?.thirdPayment +
                                                fee?.fourthPayment +
                                                fee?.fifthPayment +
                                                fee?.sixthPayment +
                                                fee?.seventhPayment +
                                                fee?.eighthPayment +
                                                fee.ninthPayment,
                                      ) - discount.value
                                    : discount.value
                                  : (discount.value / 100) * fee?.fullPayment // Annual: discount = % of all payments (fullPayment)
                                : 0)
                            : fee?.downPayment) +
                            FEES[paymentMethod] +
                            (fee?._type === 'fullTermPayment' ? 500 : 0) || 0,
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <label className="flex items-center mt-10 space-x-3 font-medium cursor-pointer">
            <input
              checked={agree}
              type="checkbox"
              onChange={() => setAgree(!agree)}
            />
            <span>
              Yes, I agree. My responses will be saved in Living Pupil
              Homeschool&apos;s Database
            </span>
          </label>
        </div>
      )
    );
  };

  // Bank transfer modal functions
  const toggleBankTransferModal = () =>
    setShowBankTransferModal(!showBankTransferModal);

  const handlePaymentProofUpload = async () => {
    if (!paymentProofFile) {
      toast.error('No transaction or file selected');
      return;
    }
    if (!transactionId) {
      toast.error('No transactionId');
      return;
    }
    setUploadingProof(true);
    try {
      const extension = paymentProofFile.name.split('.').pop();
      const fileName = `payment-proof-${crypto
        .createHash('md5')
        .update(paymentProofFile.name + Date.now())
        .digest('hex')
        .substring(0, 12)}-${format(
        new Date(),
        'yyyy.MM.dd.kk.mm.ss',
      )}.${extension}`;
      const storageRef = ref(storage, fileName);
      const uploadTask = uploadBytesResumable(storageRef, paymentProofFile);
      const downloadURL = await new Promise((resolve, reject) => {
        uploadTask.on(
          'state_changed',
          // Optional: track progress if you want
          undefined,
          (error) => reject(error),
          async () => {
            try {
              const url = await getDownloadURL(uploadTask.snapshot.ref);
              resolve(url);
            } catch (err) {
              reject(err);
            }
          },
        );
      });
      const response = await api('/api/transactions/payment-proof', {
        method: 'PUT',
        body: {
          transactionId: transactionId,
          paymentProofLink: downloadURL,
        },
      });
      if (response.errors) {
        Object.values(response.errors).forEach((err) => toast.error(err.msg));
      } else {
        toast.success('Payment proof uploaded successfully!');
        toast.success('It will be verified within 24–48 hours.');
        toggleBankTransferModal();
        setPaymentProofFile(null);
      }
    } catch (error) {
      console.error('Error uploading payment proof:', error);
      toast.error('Error uploading payment proof');
    } finally {
      setUploadingProof(false);
    }
  };

  return (
    <AccountLayout>
      {workspace ? (
        <>
          <Meta
            title={`Living Pupil Homeschool - ${workspace.name} | Profile`}
          />
          <Content.Title
            title={workspace.name}
            subtitle="This is the student record information"
          />
          <Content.Divider />
          {!workspace.studentRecord ? (
            <>
            <EnrollmentUpdateAnnouncement
              onResolved={() => setGradeSelectionReady(true)}
            />
            <OrientationGate
              show={gradeSelectionReady && !orientationComplete}
              initialGradeLevel={incomingGradeLevel}
              initialSchoolYear={schoolYear || SCHOOL_YEAR.SY_2026_2027}
              onComplete={handleOrientationComplete}
            />
            <Content.Container>
              <div className="flex justify-between w-full md:flex-wrap md:space-x-5">
                {steps.map((name, index) => (
                  <div
                    key={index}
                    className="flex flex-col items-center justify-center w-1/3 space-y-3 cursor-pointer md:w-auto"
                    onClick={() => goToStep(index)}
                  >
                    <div
                      className={`w-8 h-8 flex items-center justify-center rounded-full ${
                        step === index
                          ? 'bg-secondary-400'
                          : index < step
                            ? 'bg-green-400'
                            : 'bg-gray-200'
                      }`}
                    >
                      {index < step ? (
                        <CheckIcon className="w-5 h-5 text-white" />
                      ) : (
                        <div className="w-3 h-3 bg-white rounded-full" />
                      )}
                    </div>
                    <span className="text-xs text-center">{name}</span>
                  </div>
                ))}
              </div>
              <div className="px-3 py-3 text-sm text-blue-500 border-2 border-blue-600 rounded bg-blue-50">
                <p>
                  All fields marked with an{' '}
                  <span className="font-bold text-red-600">*</span> are{' '}
                  <strong>required</strong>
                </p>
              </div>
              <Card>
                <Card.Body title={steps[step]}>{renderTab()}</Card.Body>
                <Card.Footer>
                  {step > 0 ? (
                    <Button
                      className="text-white bg-primary-600 hover:bg-primary-500"
                      onClick={previous}
                    >
                      Previous
                    </Button>
                  ) : (
                    <span />
                  )}
                  <Button
                    className="text-white bg-primary-600 hover:bg-primary-500"
                    disabled={!validateNext}
                    onClick={next}
                  >
                    {step === steps.length - 1 ? 'Proceed' : 'Next'}
                  </Button>
                </Card.Footer>
              </Card>
            </Content.Container>
            </>
          ) : (
            <Content.Container>
              <Card>
                <Card.Body
                  title="Student Record Information"
                  // subtitle={`Last Updated: ${workspace.studentRecord.updatedAt}`}
                >
                  <div className="flex flex-row items-center py-5 space-x-10">
                    <div className="relative flex items-center justify-center w-32 h-32 overflow-hidden text-center text-white bg-gray-400 rounded-full">
                      <label
                        className="text-center cursor-pointer group"
                        htmlFor="filePicture"
                      >
                        {workspace.studentRecord.image ? (
                          <Image
                            alt={workspace.studentRecord.firstName}
                            className="rounded-full group-hover:opacity-25"
                            layout="fill"
                            loading="lazy"
                            objectFit="cover"
                            objectPosition="top"
                            src={pictureLink || workspace.studentRecord.image}
                          />
                        ) : (
                          <UserIcon className="w-16 h-16" />
                        )}
                        <input
                          id="filePicture"
                          className="hidden text-xs"
                          accept=".jpeg,.jpg,.png"
                          name="filePicture"
                          onChange={(e) =>
                            handlePictureUpload(
                              e,
                              true,
                              workspace.studentRecord.studentId,
                            )
                          }
                          type="file"
                        />
                        <span className="text-xs">Click to Upload</span>
                      </label>
                    </div>
                    <div className="space-y-3">
                      <h2 className="text-4xl font-medium">
                        {workspace.studentRecord.firstName}{' '}
                        {workspace.studentRecord.middleName}{' '}
                        {workspace.studentRecord.lastName}
                      </h2>
                      <div>
                        <h3 className="text-sm text-gray-400">
                          <span className="font-bold">Student Record ID: </span>
                          <span>
                            {workspace.studentRecord.studentId}
                          </span>
                        </h3>
                      </div>
                    </div>
                  </div>
                  <hr className="border-dashed" />
                  <div className="flex flex-row space-x-10">
                    <div className="w-1/2 space-y-10">
                      <div>
                        <h4 className="font-bold text-gray-600">
                          Program and Accreditation
                        </h4>
                        <p className="text-2xl">
                          {PROGRAM[workspace.studentRecord.program]} -{' '}
                          {ACCREDITATION[workspace.studentRecord.accreditation]}
                        </p>
                      </div>
                      <div>
                        <h4 className="font-bold text-gray-600">Birth Date</h4>
                        <p className="text-2xl">
                          {format(
                            new Date(workspace.studentRecord.birthDate),
                            'MMMM dd, yyyy',
                          )}{' '}
                          (
                          {differenceInYears(
                            new Date(),
                            new Date(workspace.studentRecord.birthDate),
                          )}{' '}
                          years old )
                        </p>
                      </div>
                      <div>
                        <h4 className="font-bold text-gray-600">
                          Former School
                        </h4>
                        <p className="text-2xl capitalize">
                          {workspace.studentRecord.formerSchoolName}
                        </p>
                        <p className="text-lg">
                          {workspace.studentRecord.formerSchoolAddress}
                        </p>
                      </div>
                    </div>
                    <div className="w-1/2 space-y-10">
                      <div>
                        <h4 className="font-bold text-gray-600">Grade Level</h4>
                        <p className="text-2xl">
                          {
                            GRADE_LEVEL[
                              workspace.studentRecord.incomingGradeLevel
                            ]
                          }
                        </p>
                      </div>
                      <div>
                        <h4 className="font-bold text-gray-600">Gender</h4>
                        <p className="text-2xl capitalize">
                          {workspace.studentRecord.gender.toLowerCase()}
                        </p>
                      </div>
                      <div>
                        <h4 className="font-bold text-gray-600">Religion</h4>
                        <p className="text-2xl capitalize">
                          {RELIGION[workspace.studentRecord.religion]}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* ID Picture Download Section */}
                  {(workspace.studentRecord.idPictureFront ||
                    workspace.studentRecord.idPictureBack) && (
                    <div className="mt-6 p-4 border rounded-lg bg-gray-50">
                      <h4 className="font-bold text-gray-600 mb-3">
                        ID Picture
                      </h4>
                      <div className="flex items-center space-x-4">
                        {workspace.studentRecord.idPictureFront && (
                          <div className="relative w-24 h-24 overflow-hidden rounded-lg border">
                            <Image
                              alt="ID Picture Front"
                              className="object-cover"
                              layout="fill"
                              loading="lazy"
                              src={workspace.studentRecord.idPictureFront}
                            />
                          </div>
                        )}
                        {workspace.studentRecord.idPictureBack && (
                          <div className="relative w-24 h-24 overflow-hidden rounded-lg border">
                            <Image
                              alt="ID Picture Back"
                              className="object-cover"
                              layout="fill"
                              loading="lazy"
                              src={workspace.studentRecord.idPictureBack}
                            />
                          </div>
                        )}
                        <div className="flex flex-col space-y-2">
                          <p className="text-sm text-gray-600">
                            Official ID pictures uploaded by admin
                          </p>
                          <div className="flex space-x-2">
                            {workspace.studentRecord.idPictureFront && (
                              <Link
                                href={workspace.studentRecord.idPictureFront}
                              >
                                <a
                                  className="px-3 py-1 text-sm text-blue-600 border border-blue-600 rounded hover:bg-blue-600 hover:text-white transition-colors"
                                  target="_blank"
                                >
                                  View Front
                                </a>
                              </Link>
                            )}
                            {workspace.studentRecord.idPictureBack && (
                              <Link
                                href={workspace.studentRecord.idPictureBack}
                              >
                                <a
                                  className="px-3 py-1 text-sm text-blue-600 border border-blue-600 rounded hover:bg-blue-600 hover:text-white transition-colors"
                                  target="_blank"
                                >
                                  View Back
                                </a>
                              </Link>
                            )}
                            {workspace.studentRecord.idPictureFront && (
                              <a
                                className="px-3 py-1 text-sm text-green-600 border border-green-600 rounded hover:bg-green-600 hover:text-white transition-colors"
                                download
                                href={workspace.studentRecord.idPictureFront}
                              >
                                Download Front
                              </a>
                            )}
                            {workspace.studentRecord.idPictureBack && (
                              <a
                                className="px-3 py-1 text-sm text-green-600 border border-green-600 rounded hover:bg-green-600 hover:text-white transition-colors"
                                download
                                href={workspace.studentRecord.idPictureBack}
                              >
                                Download Back
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </Card.Body>
              </Card>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                <div
                  className={`flex flex-col justify-between rounded ${
                    birthCertificateLink ||
                    workspace.studentRecord.liveBirthCertificate
                      ? 'border'
                      : 'border-2 border-red-400 border-dashed'
                  }`}
                >
                  <div className="flex flex-col p-5 space-y-3 overflow-auto">
                    <div className="flex flex-col space-y-5">
                      <div className="flex flex-col space-y-4 lg:flex-row lg:space-x-5 lg:space-y-0">
                        <div
                          className={`hidden lg:flex items-center justify-center w-20 h-20 text-white rounded-lg ${
                            birthCertificateLink ||
                            workspace.studentRecord.liveBirthCertificate
                              ? 'bg-primary-400'
                              : 'bg-red-200'
                          }`}
                        >
                          <DocumentIcon className="w-8 h-8" />
                        </div>
                        <div className="flex flex-col space-y-2">
                          <h4 className="text-xl font-medium">
                            Birth Certificate{' '}
                            {!birthCertificateLink &&
                              !workspace.studentRecord.liveBirthCertificate && (
                                <span className="px-3 text-sm text-red-600 bg-red-100 rounded-full">
                                  Missing
                                </span>
                              )}
                          </h4>
                          <div>
                            {birthCertificateLink ||
                            workspace.studentRecord.liveBirthCertificate ? (
                              <div className="flex flex-col space-y-2 2xl:flex-row 2xl:items-center 2xl:space-x-3 2xl:space-y-0">
                                <Link
                                  href={
                                    birthCertificateLink ||
                                    workspace.studentRecord.liveBirthCertificate
                                  }
                                >
                                  <a
                                    className="underline text-primary-500"
                                    target="_blank"
                                  >
                                    Open
                                  </a>
                                </Link>
                                <label
                                  className="px-2 py-1 text-xs text-center rounded cursor-pointer bg-secondary-500 hover:bg-secondary-600"
                                  htmlFor="fileBirthCertificateReplace"
                                >
                                  Replace
                                </label>
                                <input
                                  id="fileBirthCertificateReplace"
                                  className="hidden text-xs"
                                  accept=".gif,.jpeg,.jpg,.png,.pdf"
                                  name="fileBirthCertificateReplace"
                                  onChange={(e) =>
                                    handleBirthCertificateUpload(
                                      e,
                                      true,
                                      workspace.studentRecord.studentId,
                                    )
                                  }
                                  type="file"
                                />
                              </div>
                            ) : (
                              <>
                                <label
                                  className="px-2 py-1 text-xs text-center rounded cursor-pointer bg-secondary-500 hover:bg-secondary-600"
                                  htmlFor="fileBirthCertificate"
                                >
                                  Upload Document
                                </label>
                                <input
                                  id="fileBirthCertificate"
                                  className="hidden text-xs"
                                  accept=".gif,.jpeg,.jpg,.png,.pdf"
                                  name="fileBirthCertificate"
                                  onChange={(e) =>
                                    handleBirthCertificateUpload(
                                      e,
                                      true,
                                      workspace.studentRecord.studentId,
                                    )
                                  }
                                  type="file"
                                />
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                <div
                  className={`flex flex-col justify-between rounded ${
                    reportCardLink || workspace.studentRecord.reportCard
                      ? 'border'
                      : 'border-2 border-red-400 border-dashed'
                  }`}
                >
                  <div className="flex flex-col p-5 space-y-3 overflow-auto">
                    <div className="flex flex-col space-y-5">
                      <div className="flex flex-col space-y-4 lg:flex-row lg:space-x-5 lg:space-y-0">
                        <div
                          className={`hidden lg:flex items-center justify-center w-20 h-20 text-white rounded-lg ${
                            reportCardLink || workspace.studentRecord.reportCard
                              ? 'bg-primary-400'
                              : 'bg-red-200'
                          }`}
                        >
                          <DocumentIcon className="w-8 h-8" />
                        </div>
                        <div className="flex flex-col space-y-2">
                          <h4 className="text-xl font-medium">
                            Report Card{' '}
                            {!reportCardLink &&
                              !workspace.studentRecord.reportCard && (
                                <span className="px-3 text-sm text-red-600 bg-red-100 rounded-full">
                                  Missing
                                </span>
                              )}
                          </h4>
                          <div className="flex items-center space-x-3">
                            {reportCardLink ||
                            workspace.studentRecord.reportCard ? (
                              <>
                                <Link
                                  href={
                                    reportCardLink ||
                                    workspace.studentRecord.reportCard
                                  }
                                >
                                  <a
                                    className="underline text-primary-500"
                                    target="_blank"
                                  >
                                    Open
                                  </a>
                                </Link>
                                <span>&bull;</span>
                                <label
                                  className="px-2 py-1 text-xs text-center rounded cursor-pointer bg-secondary-500 hover:bg-secondary-600"
                                  htmlFor="fileReportCardReplace"
                                >
                                  Replace
                                </label>
                                <input
                                  id="fileReportCardReplace"
                                  className="hidden text-xs"
                                  accept=".gif,.jpeg,.jpg,.png,.pdf"
                                  name="fileReportCardReplace"
                                  onChange={(e) =>
                                    handleReportCardUpload(
                                      e,
                                      true,
                                      workspace.studentRecord.studentId,
                                    )
                                  }
                                  type="file"
                                />
                              </>
                            ) : (
                              <>
                                <label
                                  className="px-2 py-1 text-xs text-center rounded cursor-pointer bg-secondary-500 hover:bg-secondary-600"
                                  htmlFor="fileReportCard"
                                >
                                  Upload Document
                                </label>
                                <input
                                  id="fileReportCard"
                                  className="hidden text-xs"
                                  accept=".gif,.jpeg,.jpg,.png,.pdf"
                                  name="fileReportCard"
                                  onChange={(e) =>
                                    handleReportCardUpload(
                                      e,
                                      true,
                                      workspace.studentRecord.studentId,
                                    )
                                  }
                                  type="file"
                                />
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                <div
                  className={`flex flex-col justify-between rounded ${
                    gapYearAgreementLink ||
                    workspace.studentRecord.gapYearAgreement
                      ? 'border'
                      : 'border-2 border-gray-300 border-dashed'
                  }`}
                >
                  <div className="flex flex-col p-5 space-y-3 overflow-auto">
                    <div className="flex flex-col space-y-5">
                      <div className="flex flex-col space-y-4 lg:flex-row lg:space-x-5 lg:space-y-0">
                        <div
                          className={`hidden lg:flex items-center justify-center w-20 h-20 text-white rounded-lg ${
                            gapYearAgreementLink ||
                            workspace.studentRecord.gapYearAgreement
                              ? 'bg-primary-400'
                              : 'bg-gray-300'
                          }`}
                        >
                          <DocumentIcon className="w-8 h-8" />
                        </div>
                        <div className="flex flex-col space-y-2">
                          <h4 className="text-xl font-medium">
                            Gap Year Agreement
                          </h4>
                          <p className="text-sm text-gray-500">
                            Optional — for Gap Year Program enrollees
                          </p>
                          <div className="flex items-center space-x-3">
                            {gapYearAgreementLink ||
                            workspace.studentRecord.gapYearAgreement ? (
                              <>
                                <Link
                                  href={
                                    gapYearAgreementLink ||
                                    workspace.studentRecord.gapYearAgreement
                                  }
                                >
                                  <a
                                    className="underline text-primary-500"
                                    target="_blank"
                                  >
                                    Open
                                  </a>
                                </Link>
                                <span>&bull;</span>
                                <label
                                  className="px-2 py-1 text-xs text-center rounded cursor-pointer bg-secondary-500 hover:bg-secondary-600"
                                  htmlFor="fileGapYearReplace"
                                >
                                  Replace
                                </label>
                                <input
                                  id="fileGapYearReplace"
                                  className="hidden text-xs"
                                  accept=".gif,.jpeg,.jpg,.png,.pdf"
                                  name="fileGapYearReplace"
                                  onChange={(e) =>
                                    handleGapYearUpload(
                                      e,
                                      true,
                                      workspace.studentRecord.studentId,
                                    )
                                  }
                                  type="file"
                                />
                              </>
                            ) : (
                              <>
                                <label
                                  className="px-2 py-1 text-xs text-center rounded cursor-pointer bg-secondary-500 hover:bg-secondary-600"
                                  htmlFor="fileGapYear"
                                >
                                  Upload Document
                                </label>
                                <input
                                  id="fileGapYear"
                                  className="hidden text-xs"
                                  accept=".gif,.jpeg,.jpg,.png,.pdf"
                                  name="fileGapYear"
                                  onChange={(e) =>
                                    handleGapYearUpload(
                                      e,
                                      true,
                                      workspace.studentRecord.studentId,
                                    )
                                  }
                                  type="file"
                                />
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                <div
                  className={`flex flex-col justify-between rounded ${
                    lrnProvisionFormLink ||
                    workspace.studentRecord.lrnProvisionForm
                      ? 'border'
                      : 'border-2 border-gray-300 border-dashed'
                  }`}
                >
                  <div className="flex flex-col p-5 space-y-3 overflow-auto">
                    <div className="flex flex-col space-y-5">
                      <div className="flex flex-col space-y-4 lg:flex-row lg:space-x-5 lg:space-y-0">
                        <div
                          className={`hidden lg:flex items-center justify-center w-20 h-20 text-white rounded-lg ${
                            lrnProvisionFormLink ||
                            workspace.studentRecord.lrnProvisionForm
                              ? 'bg-primary-400'
                              : 'bg-gray-300'
                          }`}
                        >
                          <DocumentIcon className="w-8 h-8" />
                        </div>
                        <div className="flex flex-col space-y-2">
                          <h4 className="text-xl font-medium">
                            LRN Provision Form
                          </h4>
                          <p className="text-sm text-gray-500">
                            Optional — for students without an LRN
                          </p>
                          <div className="flex items-center space-x-3">
                            {lrnProvisionFormLink ||
                            workspace.studentRecord.lrnProvisionForm ? (
                              <>
                                <Link
                                  href={
                                    lrnProvisionFormLink ||
                                    workspace.studentRecord.lrnProvisionForm
                                  }
                                >
                                  <a
                                    className="underline text-primary-500"
                                    target="_blank"
                                  >
                                    Open
                                  </a>
                                </Link>
                                <span>&bull;</span>
                                <label
                                  className="px-2 py-1 text-xs text-center rounded cursor-pointer bg-secondary-500 hover:bg-secondary-600"
                                  htmlFor="fileLrnFormReplace"
                                >
                                  Replace
                                </label>
                                <input
                                  id="fileLrnFormReplace"
                                  className="hidden text-xs"
                                  accept=".gif,.jpeg,.jpg,.png,.pdf"
                                  name="fileLrnFormReplace"
                                  onChange={(e) =>
                                    handleLrnFormUpload(
                                      e,
                                      true,
                                      workspace.studentRecord.studentId,
                                    )
                                  }
                                  type="file"
                                />
                              </>
                            ) : (
                              <>
                                <label
                                  className="px-2 py-1 text-xs text-center rounded cursor-pointer bg-secondary-500 hover:bg-secondary-600"
                                  htmlFor="fileLrnForm"
                                >
                                  Upload Document
                                </label>
                                <input
                                  id="fileLrnForm"
                                  className="hidden text-xs"
                                  accept=".gif,.jpeg,.jpg,.png,.pdf"
                                  name="fileLrnForm"
                                  onChange={(e) =>
                                    handleLrnFormUpload(
                                      e,
                                      true,
                                      workspace.studentRecord.studentId,
                                    )
                                  }
                                  type="file"
                                />
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                {/* ID Picture Front Card */}
                <div
                  className={`flex flex-col justify-between rounded ${
                    idPictureFrontLink || workspace.studentRecord.idPictureFront
                      ? 'border'
                      : 'border-2 border-red-400 border-dashed'
                  }`}
                >
                  <div className="flex flex-col p-5 space-y-3 overflow-auto">
                    <div className="flex flex-col space-y-5">
                      <div className="flex flex-col space-y-4 lg:flex-row lg:space-x-5 lg:space-y-0">
                        <div
                          className={`hidden lg:flex items-center justify-center w-20 h-20 text-white rounded-lg ${
                            idPictureFrontLink ||
                            workspace.studentRecord.idPictureFront
                              ? 'bg-primary-400'
                              : 'bg-red-200'
                          }`}
                        >
                          <DocumentIcon className="w-8 h-8" />
                        </div>
                        <div className="flex flex-col space-y-2">
                          <h4 className="text-xl font-medium">
                            ID Picture (Front){' '}
                            {!idPictureFrontLink &&
                              !workspace.studentRecord.idPictureFront && (
                                <span className="px-3 text-sm text-red-600 bg-red-100 rounded-full">
                                  Missing
                                </span>
                              )}
                          </h4>
                          <div className="flex items-center space-x-3">
                            {idPictureFrontLink ||
                            workspace.studentRecord.idPictureFront ? (
                              <>
                                <Link
                                  href={
                                    idPictureFrontLink ||
                                    workspace.studentRecord.idPictureFront
                                  }
                                >
                                  <a
                                    className="underline text-primary-500"
                                    target="_blank"
                                  >
                                    Open
                                  </a>
                                </Link>
                              </>
                            ) : (
                              <span className="text-sm text-gray-500">
                                Admin upload only
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                {/* ID Picture Back Card */}
                <div
                  className={`flex flex-col justify-between rounded ${
                    idPictureBackLink || workspace.studentRecord.idPictureBack
                      ? 'border'
                      : 'border-2 border-red-400 border-dashed'
                  }`}
                >
                  <div className="flex flex-col p-5 space-y-3 overflow-auto">
                    <div className="flex flex-col space-y-5">
                      <div className="flex flex-col space-y-4 lg:flex-row lg:space-x-5 lg:space-y-0">
                        <div
                          className={`hidden lg:flex items-center justify-center w-20 h-20 text-white rounded-lg ${
                            idPictureBackLink ||
                            workspace.studentRecord.idPictureBack
                              ? 'bg-primary-400'
                              : 'bg-red-200'
                          }`}
                        >
                          <DocumentIcon className="w-8 h-8" />
                        </div>
                        <div className="flex flex-col space-y-2">
                          <h4 className="text-xl font-medium">
                            ID Picture (Back){' '}
                            {!idPictureBackLink &&
                              !workspace.studentRecord.idPictureBack && (
                                <span className="px-3 text-sm text-red-600 bg-red-100 rounded-full">
                                  Missing
                                </span>
                              )}
                          </h4>
                          <div className="flex items-center space-x-3">
                            {idPictureBackLink ||
                            workspace.studentRecord.idPictureBack ? (
                              <>
                                <Link
                                  href={
                                    idPictureBackLink ||
                                    workspace.studentRecord.idPictureBack
                                  }
                                >
                                  <a
                                    className="underline text-primary-500"
                                    target="_blank"
                                  >
                                    Open
                                  </a>
                                </Link>
                              </>
                            ) : (
                              <span className="text-sm text-gray-500">
                                Admin upload only
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </Content.Container>
          )}
          <Modal
            show={review}
            toggle={toggleReview}
            title="Review LPHS Enrollment Details"
          >
            <div className="modal-content space-y-2">
              <div className="flex items-center px-3 py-3 space-x-3 text-sm text-red-500 border-2 border-red-600 rounded bg-red-50 scroll">
                <div className="w-5 h-5">
                  <InformationCircleIcon />
                </div>
                <p>
                  Please make sure that all information and documents submitted
                  are correct before proceeding to pay the application fee.
                </p>
              </div>
              <h3 className="text-lg font-bold">
                Student Information -{' '}
                <span className="text-primary-500">
                  {ENROLLMENT_TYPE[enrollmentType]}
                </span>
              </h3>
              <div className="px-3 text-sm">
                <p>
                  <strong>Name:</strong> {lastName}, {firstName} {middleName}
                </p>
                <p className="capitalize">
                  <strong>Incoming Grade Level:</strong>{' '}
                  {GRADE_LEVEL[incomingGradeLevel].toLowerCase()}
                </p>
                <p>
                  <strong>Birth Date:</strong> {birthDate?.toDateString() || 0}{' '}
                  ({age} years old)
                </p>
                <p className="capitalize">
                  <strong>Gender:</strong> {gender.toLowerCase()}
                </p>
                <p className="capitalize">
                  <strong>Religion:</strong> {RELIGION[religion].toLowerCase()}
                </p>
                <p className="capitalize">
                  <strong>Reason for homeschooling:</strong> {reason}
                </p>
                <p>
                  <strong>Former School:</strong> {formerSchoolName} (
                  {formerSchoolAddress})
                </p>
                <div>
                  <strong>ID Picture:</strong>{' '}
                  {pictureLink ? (
                    <Link href={pictureLink}>
                      <a className="text-blue-600 underline" target="_blank">
                        Link Preview
                      </a>
                    </Link>
                  ) : (
                    'N/A'
                  )}
                </div>
                <div>
                  <strong>Birth Certificate:</strong>{' '}
                  {birthCertificateLink ? (
                    <Link href={birthCertificateLink}>
                      <a className="text-blue-600 underline" target="_blank">
                        Link Preview
                      </a>
                    </Link>
                  ) : (
                    'N/A'
                  )}
                </div>
                <div>
                  <strong>Report Card:</strong>{' '}
                  {reportCardLink ? (
                    <Link href={reportCardLink}>
                      <a className="text-blue-600 underline" target="_blank">
                        Link Preview
                      </a>
                    </Link>
                  ) : (
                    'N/A'
                  )}
                </div>
                <p>
                  <strong>Previous School Type:</strong>{' '}
                  {previousSchoolType
                    ? PREVIOUS_SCHOOL_TYPE[previousSchoolType]
                    : 'N/A'}
                </p>
                <div>
                  <strong>Gap Year Agreement:</strong>{' '}
                  {gapYearAgreementLink ? (
                    <Link href={gapYearAgreementLink}>
                      <a className="text-blue-600 underline" target="_blank">
                        Link Preview
                      </a>
                    </Link>
                  ) : (
                    'N/A'
                  )}
                </div>
                <div>
                  <strong>LRN Provision Form:</strong>{' '}
                  {lrnProvisionFormLink ? (
                    <Link href={lrnProvisionFormLink}>
                      <a className="text-blue-600 underline" target="_blank">
                        Link Preview
                      </a>
                    </Link>
                  ) : (
                    'N/A'
                  )}
                </div>
              </div>
              <h3 className="text-lg font-bold">
                {PROGRAM[program]} for {GRADE_LEVEL[incomingGradeLevel]} -{' '}
                {ACCREDITATION[accreditation]} Fees
              </h3>
              <div className="p-3 text-sm leading-relaxed">
                <h3
                  className="text-sm font-bold flex items-center cursor-pointer"
                  onClick={() => setIsExpanded(!isExpanded)}
                >
                  Inclusions:
                  <span className="text-primary-500 mx-5">
                    {isExpanded ? 'Hide' : 'Show'}
                  </span>
                </h3>
                {isExpanded && (
                  <div className="flex flex-col py-5 w-full ">
                    <div className="text-left space-y-3">
                      <PortableText value={filteredProgram?.inclusions} />
                    </div>
                  </div>
                )}
              </div>
              <div className="px-3 text-sm">
                <div>
                  <p>
                    <strong>School Fees Breakdown</strong>
                  </p>
                  <table className="w-full my-5 border ">
                    <tbody>
                      <tr>
                        <td className="px-3 py-1 border">
                          {fee?._type === 'fullTermPayment'
                            ? 'Total Fee'
                            : 'Initial Fee'}
                        </td>
                        <td className="px-3 py-1 text-right border">
                          {new Intl.NumberFormat('en-US', {
                            style: 'currency',
                            currency: 'PHP',
                          }).format(
                            (fee?._type === 'fullTermPayment'
                              ? fee?.fullPayment
                              : fee?.downPayment) + (FEES[paymentMethod] || 0),
                          )}
                        </td>
                      </tr>
                      {Array.from(
                        Array(
                          fee?._type === 'fullTermPayment'
                            ? 0
                            : fee?._type === 'threeTermPayment'
                              ? 2
                              : fee?._type === 'fourTermPayment'
                                ? 3
                                : fee?._type === 'nineTermPayment'
                                  ? monthIndex
                                  : 0, // Default to 0 if none of the specified types match
                        ),
                        (_, index) => (
                          <tr key={index}>
                            <td className="px-3 py-1 border">
                              {fee?._type === 'fullTermPayment'
                                ? ''
                                : fee?._type === 'threeTermPayment'
                                  ? `Three (3) Term Payment #${index + 1}`
                                  : fee?._type === 'fourTermPayment'
                                    ? `Four (4) Term Payment #${index + 1}`
                                    : fee?._type === 'nineTermPayment'
                                      ? `Monthly Term Payment #${index + 1}`
                                      : `Unknown Payment Type #${index + 1}`}
                            </td>
                            <td className="px-3 py-1 text-right border">
                              {new Intl.NumberFormat('en-US', {
                                style: 'currency',
                                currency: 'PHP',
                              }).format(
                                (fee?._type === 'fullTermPayment'
                                  ? 0
                                  : fee?._type === 'nineTermPayment'
                                    ? monthlyPayment // Render monthly payment for nineTermPayment
                                    : fee && fee[payments[index + 1]]) +
                                  (FEES[paymentMethod] || 0),
                              )}{' '}
                              {discount &&
                              discount?.code
                                ?.toLowerCase()
                                .includes('pastor') ? (
                                <span className="text-red-600">
                                  (-
                                  {new Intl.NumberFormat('en-US', {
                                    style: 'currency',
                                    currency: 'PHP',
                                  }).format(
                                    fee?._type === 'nineTermPayment'
                                      ? monthlyPayment -
                                          (discount?.value - fee?.downPayment) /
                                            9
                                      : fee &&
                                          fee[payments[index + 1]] -
                                            (discount?.value -
                                              fee?.downPayment) /
                                              3,
                                  )}
                                  )
                                </span>
                              ) : (
                                index === 0 &&
                                discount && (
                                  <span className="text-red-600">
                                    (-
                                    {new Intl.NumberFormat('en-US', {
                                      style: 'currency',
                                      currency: 'PHP',
                                    }).format(
                                      discount?.type === 'VALUE'
                                        ? discount?.value
                                        : (discount?.value / 100) *
                                            Math.ceil(
                                              fee?._type === 'fullTermPayment'
                                                ? fee?.fullPayment
                                                : fee?._type ===
                                                    'threeTermPayment'
                                                  ? fee?.downPayment +
                                                    fee?.secondPayment +
                                                    fee?.thirdPayment
                                                  : fee?._type ===
                                                      'fourTermPayment'
                                                    ? fee?.downPayment +
                                                      fee?.secondPayment +
                                                      fee?.thirdPayment +
                                                      fee?.fourthPayment
                                                    : fee?.downPayment +
                                                      fee?.secondPayment +
                                                      fee?.thirdPayment +
                                                      fee?.fourthPayment +
                                                      fee?.fifthPayment +
                                                      fee?.sixthPayment +
                                                      fee?.seventhPayment +
                                                      fee?.eighthPayment +
                                                      fee?.ninthPayment,
                                            ),
                                    )}
                                    )
                                  </span>
                                )
                              )}
                            </td>
                          </tr>
                        ),
                      )}
                      <tr>
                        <td className="px-3 py-1 border">Miscellaneous: </td>
                        <td className="px-3 py-1 text-right text-primary-600 border">
                          {new Intl.NumberFormat('en-US', {
                            style: 'currency',
                            currency: 'PHP',
                          }).format(500)}
                        </td>
                      </tr>
                      {discount && (
                        <tr>
                          <td className="px-3 py-1 border">
                            Total Discounts:{' '}
                            <strong className="text-green-600">
                              {discountCode || '-'}{' '}
                              {`${
                                discount
                                  ? `(${Number(discount.value).toFixed(2)}${
                                      discount.type === 'VALUE' ? 'Php' : '%'
                                    })`
                                  : ''
                              }`}
                            </strong>
                          </td>
                          <td className="px-3 py-1 text-right text-red-600 border">
                            {new Intl.NumberFormat('en-US', {
                              style: 'currency',
                              currency: 'PHP',
                            }).format(
                              discount
                                ? discount.type === 'VALUE'
                                  ? (discount?.code
                                      ?.toLowerCase()
                                      .includes('pastor')
                                      ? Math.ceil(
                                          fee?._type === 'fullTermPayment'
                                            ? fee?.fullPayment
                                            : fee?._type === 'threeTermPayment'
                                              ? fee?.downPayment +
                                                fee?.secondPayment +
                                                fee?.thirdPayment
                                              : fee?._type === 'fourTermPayment'
                                                ? fee?.downPayment +
                                                  fee?.secondPayment +
                                                  fee?.thirdPayment +
                                                  fee?.fourthPayment
                                                : fee?.downPayment +
                                                  fee?.secondPayment +
                                                  fee?.thirdPayment +
                                                  fee?.fourthPayment +
                                                  fee?.fifthPayment +
                                                  fee?.sixthPayment +
                                                  fee?.seventhPayment +
                                                  fee?.eighthPayment +
                                                  fee?.ninthPayment,
                                        ) - discount.value
                                      : Number(discount.value).toFixed(2)) * -1
                                  : Math.ceil(
                                      fee?._type === 'fullTermPayment'
                                        ? fee?.fullPayment // Annual: discount = % of all payments (fullPayment)
                                        : fee?._type === 'threeTermPayment'
                                          ? fee?.downPayment +
                                            fee?.secondPayment +
                                            fee?.thirdPayment // Semi-annual: discount = % of all payments
                                          : fee?._type === 'fourTermPayment'
                                            ? fee?.downPayment +
                                              fee?.secondPayment +
                                              fee?.thirdPayment +
                                              fee?.fourthPayment // Quarterly: discount = % of all payments
                                            : fee?.downPayment +
                                              fee?.secondPayment +
                                              fee?.thirdPayment +
                                              fee?.fourthPayment +
                                              fee?.fifthPayment +
                                              fee?.sixthPayment +
                                              fee?.seventhPayment +
                                              fee?.eighthPayment +
                                              fee?.ninthPayment, // Monthly: discount = % of all payments
                                    ) *
                                    (discount.value / 100) *
                                    -1
                                : 0,
                            )}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                <h4 className="text-lg font-bold">
                  Total School Fees:{' '}
                  <span className="text-primary-500">
                    {new Intl.NumberFormat('en-US', {
                      style: 'currency',
                      currency: 'PHP',
                    }).format(
                      Math.ceil(
                        fee?._type === 'fullTermPayment'
                          ? fee?.fullPayment
                          : fee?._type === 'threeTermPayment'
                            ? fee?.downPayment +
                              fee?.secondPayment +
                              fee?.thirdPayment
                            : fee?._type === 'fourTermPayment'
                              ? fee?.downPayment +
                                fee?.secondPayment +
                                fee?.thirdPayment +
                                fee?.fourthPayment
                              : fee?.downPayment +
                                fee?.secondPayment +
                                fee?.thirdPayment +
                                fee?.fourthPayment +
                                fee?.fifthPayment +
                                fee?.sixthPayment +
                                fee?.seventhPayment +
                                fee?.eighthPayment +
                                fee?.ninthPayment,
                      ) +
                        500 +
                        (fee?._type === 'fullTermPayment'
                          ? FEES[paymentMethod] || 0
                          : fee?._type === 'threeTermPayment'
                            ? (FEES[paymentMethod] || 0) * 3
                            : fee?._type === 'fourTermPayment'
                              ? (FEES[paymentMethod] || 0) * 4
                              : fee?._type === 'nineTermPayment'
                                ? (FEES[paymentMethod] || 0) * (monthIndex + 1)
                                : FEES[paymentMethod] || 0) -
                        (discount
                          ? discount?.type === 'VALUE'
                            ? discount?.code?.toLowerCase().includes('pastor')
                              ? Math.ceil(
                                  fee?._type === 'fullTermPayment'
                                    ? fee?.fullPayment
                                    : fee?._type === 'threeTermPayment'
                                      ? fee?.downPayment +
                                        fee?.secondPayment +
                                        fee?.thirdPayment
                                      : fee?._type === 'fourTermPayment'
                                        ? fee?.downPayment +
                                          fee?.secondPayment +
                                          fee?.thirdPayment +
                                          fee?.fourthPayment
                                        : fee?.downPayment +
                                          fee?.secondPayment +
                                          fee?.thirdPayment +
                                          fee?.fourthPayment +
                                          fee?.fifthPayment +
                                          fee?.sixthPayment +
                                          fee?.seventhPayment +
                                          fee?.eighthPayment +
                                          fee?.ninthPayment,
                                ) - discount.value
                              : discount.value
                            : (discount.value / 100) *
                              (fee?._type === 'fullTermPayment'
                                ? fee?.fullPayment // Annual: discount = % of all payments (fullPayment)
                                : fee?._type === 'threeTermPayment'
                                  ? fee?.downPayment +
                                    fee?.secondPayment +
                                    fee?.thirdPayment // Semi-annual: discount = % of all payments
                                  : fee?._type === 'fourTermPayment'
                                    ? fee?.downPayment +
                                      fee?.secondPayment +
                                      fee?.thirdPayment +
                                      fee?.fourthPayment // Quarterly: discount = % of all payments
                                    : fee?.downPayment +
                                      fee?.secondPayment +
                                      fee?.thirdPayment +
                                      fee?.fourthPayment +
                                      fee?.fifthPayment +
                                      fee?.sixthPayment +
                                      fee?.seventhPayment +
                                      fee?.eighthPayment +
                                      fee?.ninthPayment) // Monthly: discount = % of all payments
                          : 0) || 0,
                    )}
                  </span>
                </h4>
              </div>
              <div className="flex items-center px-3 py-3 space-x-3 text-sm text-blue-500 border-2 border-blue-600 rounded bg-blue-50">
                <div className="w-5 h-5">
                  <InformationCircleIcon />
                </div>
                <p>
                  <strong>NOTE</strong>: Succeeding payments will always incur
                  payment gateway fees per transaction.
                </p>
              </div>
              {viewFees ? (
                <>
                  <div className="space-y-3">
                    {paymentLink &&
                      schoolYear !== '2026-2027' &&
                      workspace?.studentRecord?.schoolYear !== '2026-2027' && (
                        <a
                          className="inline-block w-full py-2 text-center rounded bg-secondary-500 hover:bg-secondary-400 disabled:opacity-25"
                          href={paymentLink}
                          target="_blank"
                        >
                          Pay via Dragon Pay
                        </a>
                      )}
                    <button
                      className="inline-block w-full py-2 text-center rounded bg-blue-500 hover:bg-blue-400 disabled:opacity-25"
                      onClick={toggleBankTransferModal}
                    >
                      Pay via Bank Transfer
                    </button>
                    <button
                      type="button"
                      className="inline-block w-full py-2 text-center text-white rounded bg-primary-500 hover:bg-primary-400 disabled:opacity-25"
                      onClick={goToDashboard}
                    >
                      View Dashboard
                    </button>
                  </div>
                </>
              ) : (
                <button
                  className="w-full py-2 text-center rounded bg-secondary-500 hover:bg-secondary-400 disabled:opacity-25"
                  disabled={isSubmitting || !orientationComplete}
                  onClick={submit}
                >
                  {isSubmitting ? 'Processing...' : 'Submit Record'}
                </button>
              )}
            </div>
          </Modal>

          {/* Bank Transfer Payment Modal */}
          <Modal
            show={showBankTransferModal}
            title="Bank Transfer Payment"
            toggle={toggleBankTransferModal}
          >
            <div className="space-y-6">
              <div className="text-center bg-green-50 p-4 rounded-lg border-2 border-green-200">
                <h3 className="text-lg font-semibold text-green-800 mb-2">
                  Total Payment Amount
                </h3>
                <div className="text-3xl font-bold text-green-600">
                  {new Intl.NumberFormat('en-US', {
                    style: 'currency',
                    currency: 'PHP',
                  }).format(paymentAmount)}
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Union Bank Option */}
                <div className="border-2 border-gray-200 rounded-lg p-4 hover:border-blue-500 transition-colors">
                  <div className="text-center mb-4">
                    <div className="flex items-center justify-center mb-2">
                      <div
                        className="w-12 h-12 rounded-lg flex items-center justify-center"
                        style={{ backgroundColor: '#FF7F00' }}
                      >
                        <span className="text-white text-lg font-bold">UB</span>
                      </div>
                    </div>
                    <h3 className="text-lg font-semibold text-gray-800">
                      Union Bank
                    </h3>
                  </div>
                  <div className="text-center">
                    <Image
                      src="/files/qr/ub_qr.jpg"
                      alt="Union Bank QR Code"
                      width={200}
                      height={200}
                      className="mx-auto border border-gray-300 rounded-lg"
                    />
                    <p className="text-xs text-gray-500 mt-2">
                      Scan to pay via Union Bank
                    </p>
                    <div className="mt-2">
                      <button
                        onClick={() => {
                          const link = document.createElement('a');
                          link.href = '/files/qr/ub_qr.jpg';
                          link.download = 'union-bank-qr.jpg';
                          link.click();
                        }}
                        className="w-full py-2 px-3 text-white rounded hover:bg-orange-600 transition-colors text-sm"
                        style={{ backgroundColor: '#FF7F00' }}
                      >
                        Download QR Code
                      </button>
                    </div>
                  </div>
                </div>

                {/* Security Bank Option */}
                <div className="border-2 border-gray-200 rounded-lg p-4 hover:border-blue-700 transition-colors">
                  <div className="text-center mb-4">
                    <div className="flex items-center justify-center mb-2">
                      <div
                        className="w-12 h-12 rounded-lg flex items-center justify-center"
                        style={{ backgroundColor: '#005EB8' }}
                      >
                        <span className="text-white text-lg font-bold">SB</span>
                      </div>
                    </div>
                    <h3 className="text-lg font-semibold text-gray-800">
                      Security Bank
                    </h3>
                  </div>
                  <div className="text-center">
                    <Image
                      src="/files/qr/security_bank_qr.png"
                      alt="Security Bank QR Code"
                      width={260}
                      height={398}
                      className="mx-auto border border-gray-300 rounded-lg"
                    />
                    <p className="text-xs text-gray-500 mt-2">
                      Scan to pay via Security Bank
                    </p>
                    <div className="mt-2">
                      <button
                        onClick={() => {
                          const link = document.createElement('a');
                          link.href = '/files/qr/security_bank_qr.png';
                          link.download = 'security-bank-qr.png';
                          link.click();
                        }}
                        className="w-full py-2 px-3 text-white rounded hover:opacity-90 transition-colors text-sm"
                        style={{ backgroundColor: '#005EB8' }}
                      >
                        Download QR Code
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-blue-50 p-4 rounded-lg">
                <h4 className="font-semibold text-blue-800 mb-2">
                  Payment Instructions:
                </h4>
                <ol className="list-decimal list-inside space-y-1 text-sm text-blue-700">
                  <li>
                    Choose your preferred payment method (Union Bank or Security
                    Bank)
                  </li>
                  <li>Transfer the exact amount shown above</li>
                  <li>Use your student name as payment description</li>
                  <li>Keep your payment receipt for verification</li>
                  <li>Upload your proof of payment using the form below</li>
                  <li>Payment will be verified within 24-48 hours</li>
                </ol>
              </div>

              {/* Payment Proof Upload */}
              <div className="bg-yellow-50 p-4 rounded-lg">
                <h4 className="font-semibold text-yellow-800 mb-2">
                  Upload Payment Proof
                </h4>
                <div className="space-y-3">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setPaymentProofFile(e.target.files[0])}
                    className="w-full p-2 border border-gray-300 rounded text-sm"
                  />
                  {paymentProofFile && (
                    <div className="text-sm text-green-600">
                      ✓ {paymentProofFile.name} selected
                    </div>
                  )}
                  <button
                    onClick={handlePaymentProofUpload}
                    disabled={!paymentProofFile || uploadingProof}
                    className="w-full py-2 px-4 bg-yellow-600 text-white rounded hover:bg-yellow-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {uploadingProof ? 'Uploading...' : 'Upload Payment Proof'}
                  </button>
                </div>
              </div>
            </div>
          </Modal>
        </>
      ) : null}
    </AccountLayout>
  );
};

export const getServerSideProps = async (context) => {
  const session = await getSession(context);
  const [guardian, schoolFees, programs] = await Promise.all([
    getGuardianInformation(session.user?.userId),
    sanityClient.fetch(`*[_type == 'schoolFees']{...}`),
    sanityClient.fetch(`*[_type == 'programs']`),
  ]);
  return {
    props: {
      guardian,
      schoolFees,
      programs,
      userEmail: session?.user?.email || '',
    },
  };
};

export default Workspace;
