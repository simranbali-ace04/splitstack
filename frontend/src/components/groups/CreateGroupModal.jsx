import { useCallback, useEffect, useRef, useState } from "react";
import { Plus } from "lucide-react";
import Modal from "../ui/Modal.jsx";
import Alert from "../ui/Alert.jsx";
import Button from "../ui/Button.jsx";
import Input from "../ui/Input.jsx";
import MemberPicker from "./MemberPicker.jsx";
import { createGroup } from "../../services/groupService.js";

function CreateGroupModal({ open, onClose, onCreated }) {
  const [name, setName] = useState("");
  const [selectedMembers, setSelectedMembers] = useState([]);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const mountedRef = useRef(true);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    submittingRef.current = false;
    setIsSubmitting(false);
    setName("");
    setSelectedMembers([]);
    setErrors({});
    setSubmitError("");
  }, [open]);

  const handleClose = useCallback(() => {
    if (submittingRef.current) return;
    onCloseRef.current?.();
  }, []);

  function handleNameChange(event) {
    setName(event.target.value);
    if (errors.name) {
      setErrors((current) => {
        if (!current.name) return current;
        const next = { ...current };
        delete next.name;
        return next;
      });
    }
    if (submitError) setSubmitError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submittingRef.current) return;

    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrors({ name: "Group name is required." });
      return;
    }

    setErrors({});
    submittingRef.current = true;
    setIsSubmitting(true);
    setSubmitError("");

    try {
      const response = await createGroup({
        name: trimmedName,
        members: [
          ...new Set(selectedMembers.map((member) => String(member._id))),
        ],
      });

      if (!response?.group?._id) {
        throw new Error("The server returned an unexpected group response.");
      }

      await onCreated?.(response.group);
    } catch (error) {
      if (mountedRef.current) {
        setSubmitError(
          error?.message || "Unable to create the group. Please try again.",
        );
      }
    } finally {
      submittingRef.current = false;
      if (mountedRef.current) setIsSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Create a group"
      description="Start a shared ledger. You will be added automatically as the group admin."
      size="md"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="secondary"
            onClick={handleClose}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="create-group-form"
            loading={isSubmitting}
            loadingLabel="Creating group…"
            leftIcon={<Plus className="size-4" aria-hidden="true" />}
          >
            Create group
          </Button>
        </div>
      }
    >
      <form
        id="create-group-form"
        onSubmit={handleSubmit}
        noValidate
        className="space-y-4"
      >
        {submitError ? <Alert variant="error">{submitError}</Alert> : null}

        <Input
          label="Group name"
          name="name"
          type="text"
          autoComplete="off"
          placeholder="Trip to Manali"
          value={name}
          onChange={handleNameChange}
          error={errors.name}
          disabled={isSubmitting}
          data-autofocus
        />

        <MemberPicker
          selectedMembers={selectedMembers}
          onChange={(members) => {
            setSelectedMembers(members);
            if (submitError) setSubmitError("");
          }}
          disabled={isSubmitting}
        />
      </form>
    </Modal>
  );
}

export default CreateGroupModal;
